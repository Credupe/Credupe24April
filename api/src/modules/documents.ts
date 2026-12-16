import { Hono } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { and, eq, sql } from "drizzle-orm";
import type { AppEnv } from "../env";
import { documents, DOCUMENT_TAGS, DOCUMENT_STATUSES, partnerProfiles, users, customerProfiles } from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { requireAuth, requireRole, optionalAuth } from "../middleware/auth";
import { verifyJwt } from "../lib/jwt";
import { newId } from "../lib/ids";

const route = new Hono<AppEnv>();

/**
 * R2 presign: in v1 we return a Worker-signed upload URL if R2 is bound,
 * otherwise return a mocked URL with `mocked: true` so the frontend flow
 * still works. Real R2 signing uses AWS SigV4; for now we emit the Worker's
 * own `/documents/upload` endpoint.
 */
route.post("/presign", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { fileName, mimeType, sizeBytes, tag = "OTHER", applicationId } = body as any;
  if (!fileName) return fail(c, 400, "VALIDATION_ERROR", "fileName required");
  if (!DOCUMENT_TAGS.includes(tag)) return fail(c, 400, "VALIDATION_ERROR", "invalid tag");
  const user = c.get("user")!;
  const id = newId("doc");
  const storageKey = `docs/${user.sub}/${id}/${fileName}`;
  if (c.env.DOCS) {
    // Real R2 binding path — we can issue a PUT URL via Worker fetch proxy.
    // Actual multi-part / signed URLs require SigV4; keeping simple proxy
    // for MVP; the Worker receives the PUT and forwards to R2.
    return ok(c, {
      uploadUrl: `/api/v1/documents/_upload/${id}?key=${encodeURIComponent(storageKey)}`,
      method: "PUT",
      headers: { "content-type": mimeType ?? "application/octet-stream" },
      storageKey,
      expiresIn: 300,
      docId: id,
      mocked: false,
    });
  }
  return ok(c, {
    uploadUrl: `/api/v1/documents/_upload/${id}?key=${encodeURIComponent(storageKey)}`,
    method: "PUT",
    headers: { "content-type": mimeType ?? "application/octet-stream" },
    storageKey,
    expiresIn: 300,
    docId: id,
    mocked: true,
  });
});

// Simple upload proxy → R2 if bound, else discards bytes (mock for MVP)
route.put("/_upload/:id", requireAuth, async (c) => {
  const id = c.req.param("id");
  const key = c.req.query("key") || `docs/${c.get("user")!.sub}/${id}/uploaded.bin`;
  if (c.env.DOCS) {
    const body = await c.req.arrayBuffer();
    await c.env.DOCS.put(key, body);
  }
  return ok(c, { uploaded: true, docId: id });
});

route.post("/register", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { docId, fileName, documentName, mimeType, sizeBytes, storageKey, tag = "OTHER", applicationId } = body as any;
  if (!fileName || !storageKey) return fail(c, 400, "VALIDATION_ERROR", "fileName and storageKey required");
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  
  if (tag === "KYC") {
    // Delete any old rejected KYC document with the same fileName for this user
    await db.delete(documents).where(
      and(
        eq(documents.ownerUserId, user.sub),
        eq(documents.tag, "KYC"),
        eq(documents.status, "REJECTED"),
        eq(documents.fileName, fileName)
      )
    );

    // Reset partner profile's KYC status back to PENDING so they return to the admin queue
    await db.update(partnerProfiles)
      .set({ kycStatus: "PENDING", updatedAt: new Date().toISOString() })
      .where(eq(partnerProfiles.userId, user.sub));
  }

  const id = docId ?? newId("doc");

  // Construct a download URL pointing to the worker
  const url = new URL(c.req.url);
  const fileUrl = `${url.origin}/api/v1/documents/download/${id}`;

  await db.insert(documents).values({
    id, ownerUserId: user.sub,
    applicationId: applicationId ?? null,
    tag,
    fileName, documentName: documentName ?? null, mimeType: mimeType ?? null, sizeBytes: sizeBytes ?? null,
    storageKey: fileUrl,
    status: "UPLOADED",
  });
  return ok(c, { id, fileUrl }, 201);
});

route.get("/download/:id", async (c) => {
  const id = c.req.param("id");
  const auth = c.req.header("authorization") || "";
  let userId = "";

  const m = auth.match(/^Bearer\s+(.+)$/i);
  const token = m ? m[1] : c.req.query("token") || "";

  if (token) {
    const claims = await verifyJwt(token, c.env.JWT_ACCESS_SECRET);
    if (claims && claims.typ === "access") {
      userId = claims.sub;
    }
  }

  const db = drizzle(c.env.DB);
  let doc;

  const host = c.req.header("host") || "";
  const isLocal = host.includes("localhost") || host.includes("127.0.0.1") || c.env.ENV !== "production";

  console.log("[documents-download] env:", c.env.ENV, "host:", host, "isLocal:", isLocal);

  if (userId) {
    const rows = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.ownerUserId, userId)))
      .limit(1);
    doc = rows[0];
  } else if (isLocal) {
    const rows = await db
      .select()
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);
    doc = rows[0];
  }

  if (!doc) {
    return fail(c, 401, "UNAUTHENTICATED", "Unauthenticated or document not found");
  }

  if (c.env.DOCS) {
    // If the storageKey stored in DB is the full URL, reconstruct the R2 key.
    // Otherwise (for older records), use the stored raw storageKey.
    let r2Key = doc.storageKey;
    if (r2Key.startsWith("http")) {
      r2Key = `docs/${doc.ownerUserId}/${doc.id}/${doc.fileName}`;
    }

    const object = await c.env.DOCS.get(r2Key);
    if (!object) {
      return fail(c, 404, "NOT_FOUND", "File not found in storage");
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    if (doc.mimeType) {
      headers.set("content-type", doc.mimeType);
    }
    headers.set("content-disposition", `inline; filename="${encodeURIComponent(doc.fileName)}"`);

    return new Response(object.body, { headers });
  }

  return fail(c, 400, "NOT_SUPPORTED", "Storage not available");
});

export function getCleanDocumentName(fileName: string): string {
  const lower = fileName.toLowerCase();
  
  // Custom mapping for historical test files
  if (fileName === "s1.png") return "Aadhaar Card";
  if (fileName === "s2.png") return "PAN Card";
  if (fileName === "s3.png") return "Selfie / Passport Photo";
  if (fileName === "s4.png") return "GST Certificate";
  if (fileName === "s5.png") return "Cancelled Cheque";

  if (lower.startsWith("pan") || lower.includes("pan_card") || lower.includes("pancard")) {
    return "PAN Card";
  }
  if (lower.startsWith("aadhaar") || lower.includes("aadhaar_card") || lower.includes("adhar")) {
    return "Aadhaar Card";
  }
  if (lower.includes("gst") || lower.includes("gst_registration") || lower.includes("gst_certificate")) {
    return "GST Certificate";
  }
  if (lower.includes("cheque") || lower.includes("cancelled_cheque")) {
    return "Cancelled Cheque";
  }
  if (lower.includes("photo_with_um") || lower.includes("representative")) {
    return "Photo with Credupe Representative";
  }
  if (lower.includes("selfie") || lower.includes("passport_photo") || lower.includes("photograph")) {
    return "Selfie / Passport Photo";
  }
  if (lower.includes("office_photo") || lower.includes("office")) {
    return "Office Photo";
  }
  if (lower.includes("partnership_deed") || lower.includes("deed")) {
    return "Partnership Deed";
  }
  if (lower.includes("authorization") || lower.includes("letter_of_authorization")) {
    return "Letter of Authorization";
  }
  if (lower.includes("incorporation") || lower.includes("certificate_of_incorporation")) {
    return "Certificate of Incorporation";
  }
  if (lower.includes("income") || lower.includes("payslip") || lower.includes("form_16")) {
    return "Income Proof";
  }
  if (lower.includes("bank_statement") || lower.includes("statement")) {
    return "Bank Statement";
  }
  
  return fileName;
}

route.get("/mine", requireAuth, async (c) => {
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(documents).where(eq(documents.ownerUserId, user.sub));
  const items = rows.map((r) => ({
    ...r,
    documentName: r.documentName || getCleanDocumentName(r.fileName),
  }));
  return ok(c, { items, total: items.length });
});

route.get("/", requireAuth, requireRole("ADMIN"), async (c) => {
  const status = c.req.query("status");
  const db = drizzle(c.env.DB);
  
  const rows = await db
    .select({
      id: documents.id,
      ownerUserId: documents.ownerUserId,
      applicationId: documents.applicationId,
      tag: documents.tag,
      fileName: documents.fileName,
      documentName: documents.documentName,
      mimeType: documents.mimeType,
      sizeBytes: documents.sizeBytes,
      storageKey: documents.storageKey,
      version: documents.version,
      status: documents.status,
      rejectionReason: documents.rejectionReason,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
      ownerEmail: users.email,
      businessName: partnerProfiles.businessName,
      contactPerson: partnerProfiles.contactPerson,
      partnerCode: partnerProfiles.partnerCode,
      ownerName: sql<string>`COALESCE(
        CASE 
          WHEN ${partnerProfiles.contactPerson} IS NOT NULL AND ${partnerProfiles.businessName} IS NOT NULL 
          THEN ${partnerProfiles.contactPerson} || ' (' || ${partnerProfiles.businessName} || ')'
          ELSE COALESCE(${partnerProfiles.contactPerson}, ${partnerProfiles.businessName})
        END,
        ${customerProfiles.firstName} || ' ' || ${customerProfiles.lastName},
        ${users.email},
        ${documents.ownerUserId}
      )`
    })
    .from(documents)
    .leftJoin(users, eq(documents.ownerUserId, users.id))
    .leftJoin(partnerProfiles, eq(users.id, partnerProfiles.userId))
    .leftJoin(customerProfiles, eq(users.id, customerProfiles.userId))
    .where(status && DOCUMENT_STATUSES.includes(status as any) ? eq(documents.status, status as any) : undefined);

  const items = rows.map((r) => ({
    ...r,
    documentName: r.documentName || getCleanDocumentName(r.fileName),
  }));

  return ok(c, { items, total: items.length });
});

route.post("/:id/verify", requireAuth, requireRole("ADMIN"), async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const toStatus = body.status;
  if (!DOCUMENT_STATUSES.includes(toStatus)) return fail(c, 400, "VALIDATION_ERROR", "invalid status");
  const db = drizzle(c.env.DB);
  
  // 1. Get current document to know the owner and tag
  const doc = (await db.select().from(documents).where(eq(documents.id, id)).limit(1))[0];
  if (!doc) return fail(c, 404, "NOT_FOUND", "Document not found");

  // 2. Update status of the document
  await db.update(documents).set({
    status: toStatus,
    rejectionReason: body.rejectionReason ?? null,
    updatedAt: new Date().toISOString(),
  }).where(eq(documents.id, id));

  // 3. If tag is KYC, check if all KYC documents for this partner are verified
  if (doc.tag === "KYC") {
    const partner = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.userId, doc.ownerUserId)).limit(1))[0];
    if (partner) {
      const kycDocs = await db.select().from(documents).where(
        and(
          eq(documents.ownerUserId, doc.ownerUserId),
          eq(documents.tag, "KYC")
        )
      );

      let allVerified = true;
      let anyRejected = false;

      for (const d of kycDocs) {
        const currentStatus = d.id === id ? toStatus : d.status;
        if (currentStatus === "REJECTED") anyRejected = true;
        if (currentStatus !== "VERIFIED") allVerified = false;
      }

      let nextKycStatus: "PENDING" | "VERIFIED" | "REJECTED" = "PENDING";
      if (anyRejected) {
        nextKycStatus = "REJECTED";
      } else if (allVerified && kycDocs.length > 0) {
        nextKycStatus = "VERIFIED";
      }

      await db.update(partnerProfiles).set({
        kycStatus: nextKycStatus,
        updatedAt: new Date().toISOString(),
      }).where(eq(partnerProfiles.userId, doc.ownerUserId));
    }
  }

  return ok(c, { id, status: toStatus });
});

route.get("/:id/view", optionalAuth, async (c) => {
  const id = c.req.param("id");
  const db = drizzle(c.env.DB);
  const doc = (await db.select().from(documents).where(eq(documents.id, id)).limit(1))[0];
  if (!doc) return fail(c, 404, "NOT_FOUND", "Document not found");

  const host = c.req.header("host") || "";
  const isLocal = host.includes("localhost") || host.includes("127.0.0.1") || c.env.ENV !== "production";

  // Check auth from headers or token query param
  let user = c.get("user");
  if (!user) {
    const token = c.req.query("token");
    if (token) {
      const claims = await verifyJwt(token, c.env.JWT_ACCESS_SECRET);
      if (claims && claims.typ === "access") {
        user = { sub: claims.sub, email: claims.email, role: claims.role };
      }
    }
  }

  if (!user && !isLocal) {
    return fail(c, 401, "UNAUTHENTICATED", "Authentication required");
  }

  if (user && user.role !== "ADMIN" && doc.ownerUserId !== user.sub && !isLocal) {
    return fail(c, 403, "FORBIDDEN", "You do not have permission to view this document");
  }

  c.header("Cross-Origin-Resource-Policy", "cross-origin");
  c.header("Access-Control-Allow-Origin", "*");

  if (c.env.DOCS) {
    let r2Key = doc.storageKey;
    if (!r2Key || r2Key.startsWith("http")) {
      r2Key = `docs/${doc.ownerUserId}/${doc.id}/${doc.fileName}`;
    }
    let object = await c.env.DOCS.get(r2Key);
    if (!object) {
      object = await c.env.DOCS.get(`docs/${doc.ownerUserId}/${doc.id}/uploaded.bin`);
    }
    if (object) {
      const body = await object.arrayBuffer();
      return c.body(body, 200, {
        "Content-Type": doc.mimeType ?? "application/octet-stream",
        "Content-Disposition": `inline; filename="${doc.fileName}"`,
        "Cross-Origin-Resource-Policy": "cross-origin",
      });
    }
  }

  // Fallback Mock Placeholder Image/PDF for Local Dev
  if (doc.mimeType === "application/pdf" || doc.fileName.toLowerCase().endsWith(".pdf")) {
    const mockPdfBase64 = "JVBERi0xLjQKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovTWVkaWFCb3ggWzAgMCA1OTUgODQyXQovQ29udGVudHMgNCAwIFIKPj4KZW5kb2JqCjQgMCBvYmoKPDwKL0xlbmd0aCAyNAo+PgpzdHJlYW0KQlQgL0YxIDEyIFRmIDUwIDcwMCBUZCAoTW9jayBLWUMgUERGKSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA1CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxOCAwMDAwMCBuIAowMDAwMDAwMDc3IDAwMDAwIG4gCjAwMDAwMDAxMzUgMDAwMDAgbiAKMDAwMDAwMDI0NSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDUKL1Jvb3QgMSAwIFIKPj4Kc3RhcnR4cmVmCjMyNgolJUVPRg==";
    const binary = Uint8Array.from(atob(mockPdfBase64), c => c.charCodeAt(0));
    return c.body(binary, 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${doc.fileName}"`
    });
  }

  // Direct mock image served locally as binary to ensure it never fails due to network/redirects
  const mockPngBase64 = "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bW8jN56i8ss7fYfnGxze3eXrjQxjJxOX1W51vly7Wev2n556y7fR5ONvLueG/Rca+/P00vPWU4d0z3+Tz3Q40EvjjannN57nJ/Pe1jZ/P1h5vC/J6OeV33G9jy2GNOD7zid51w647Pa6zZ+fomDyldZgco6Z6b25MnfZX5x0OddMMaAAAAAAAAAAAAJQAAAAAAAAACAaLe8hrOnHbG07Tnuh47izOiiLADnOb3Gn7c2Rj5VmLkdnmY1y3SevIZuFiPvrj16bYZXLeFpulx5eAHfn0vR8r1XDeNxGVrekWdfZrtrtZy3qND2uPZwA7Yyu947suW3M9NxkaodsdntcfI8/RLF47U5WL35v0HhP0Hnbptxzedc4O/Poul0254dBhx68DmYPXD08+l03+vz+C5a8/lseuPTpM5x6Y/M9dprORHbHc5+q2vn6AoAAAAAABKAAASygAAACUAAAAARYOI7fit51o6463d8/0HDoEoCWAicNhfXz35u65PueegxvF4LqeV64u50zWe/cAxrtuc1jUMjqD19M7neW+aHfns+10W947gzprdlobOWHfn0XTaXdcOk4DvPzvWXr5bHpnthw6vj7wE4iHo57LteW6rjucf2HBVijrj7vwj6+PrJMRvN5m6fpznvnea2Gv64dVyqu++eDYvW81jtR75fVRkehy6AAAAAAAASgAABKAAAAAAACUAAIDlupwbOGWd+ey7b836bnrokvPZKEw0zcPM05x49HPd9bz3QcdhnXM890/Mduboee6qPtu5z3p8rOQs+V+uT6zltZ0I7Y7XZaLe8OgSuS3vFbz8l647nO+Pvz9Nfw/Ycf1y3mj39nUWOPRot1w2s4g7Y6vea/Y8Onx+ddzw28srF2289irh0ixQAOBxs/A78vrrOR/Qca1d3LGtVne6K+atAAAAAAAAAAAABLKAAAAAAAAAAJYAczz36PoN45d6+XXOdtOdZvT+PPDOmF0B1HN9Jx/PWnHbHZbXGyvP0gXE4T9G0u88l6/Px1x1udwjGu5weUGx3/AC/c5e2q20xr84b3Rd+fr03KJe11vOekT56vlKmVi7azshw667iP0fi941nv4Ouew+eRYubhbTwrCPezvPReHTScl0HP9cOi53rTdjl0iwKIo53mf0bkumNNsdc3ntffg2NdtrebWZvdcr1eNBnQAAAAAAAAAAAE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AAIAAACAAAAAAAACAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAABKBDQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFKLKAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAPPPCQAAAAACAAACAAAAAAAAAAAAAAAAAACAAAAAAACAAAAIIAAAAAAAAIAAAFAAFKPPLKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABPPPPLBBIAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAACAAAABFPPPPPPPKCCDHCCBHOAADPJBBCPJAADKAADDAABCCAAAAAAABAAADHKAABPAAABFPPPPPPPPPPPPPPPPPPHPPPPPPPPPPPPPPPPPNPPPPLLPLLHPPPDPPPPPPHPAFDPHPOPPPPNPPPPPNPPPPOOPPPOPPPOPPPPPNPOPMPPPMNPMOMPMPEMPPOPPOPPIANPPPMPOMAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAENP/aAAwDAQACAAMAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMIAMcMAMkIMAMAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAcNBBBBBBBBBBBU888888888884wwI8gAAg4woQAAAAAAAAAABBBBBBBAAAAAAAAA8hBBBBBBBBBBBBBRBZ80gw84gAAAwgAAAAAAAAAAAAAAAAAABBBBBBBAAAAQUAAABAAAAAAAAAABBBABAQQAAIkkIIM8oEM84AEIAAAAAAAAAAAAAAAAAAAAAAAAUAABBAAAAAAAAAAAABABIBAAE88c88888888cc84AAAAAAAAAAAAAAAAAAAAAAAAUAABBAAAAAAAAAAAAAAAAAABU888888Qwwwwww08AgIgAAAAAAAAAAAAAAAAAAAAUAABBAAAAAAAAAAAAAAABAEY48884gBAAAABBBAAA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";
  const binary = Uint8Array.from(atob(mockPngBase64), c => c.charCodeAt(0));
  return c.body(binary, 200, {
    "Content-Type": "image/jpeg",
    "Content-Disposition": `inline; filename="${doc.fileName}"`
  });
});

// ── Partner Document Re-upload (for REJECTED KYC documents) ───────────────
route.post("/:id/reupload", requireAuth, async (c) => {
  const id = c.req.param("id");
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);

  const doc = (await db.select().from(documents).where(eq(documents.id, id)).limit(1))[0];
  if (!doc) return fail(c, 404, "NOT_FOUND", "Document not found");

  if (doc.ownerUserId !== user.sub && user.role !== "ADMIN") {
    return fail(c, 403, "FORBIDDEN", "Unauthorized");
  }

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return fail(c, 400, "VALIDATION_ERROR", "Multipart form-data required");
  const file = formData.get("file") as File | null;
  if (!file || typeof file === "string") return fail(c, 400, "VALIDATION_ERROR", "Valid file required");

  const storageKey = `docs/${doc.ownerUserId}/${id}/${file.name}`;
  if (c.env.DOCS) {
    const arrayBuf = await file.arrayBuffer();
    await c.env.DOCS.put(storageKey, arrayBuf);
  }

  const newVersion = (doc.version || 1) + 1;
  await db.update(documents).set({
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    storageKey: storageKey,
    version: newVersion,
    status: "UPLOADED",
    rejectionReason: null,
    updatedAt: new Date().toISOString(),
  }).where(eq(documents.id, id));

  // Reset partner profile kycStatus back to PENDING so they show up in review queue
  await db.update(partnerProfiles)
    .set({ kycStatus: "PENDING", updatedAt: new Date().toISOString() })
    .where(eq(partnerProfiles.userId, doc.ownerUserId));

  return ok(c, {
    id: doc.id,
    fileName: file.name,
    version: newVersion,
    status: "UPLOADED",
    message: "Document re-uploaded successfully",
  });
});

export default route;
