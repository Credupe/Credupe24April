"use client";

const DEFAULT_PURPOSES = [
  { id: "pur_marriage", slug: "marriage", title: "Marriage", description: "Fund the wedding, venue, jewellery and celebrations.", icon: "Heart", showOnHomepage: true },
  { id: "pur_home_reno", slug: "home-renovation", title: "Home Renovation", description: "Repairs, interiors, furniture and upgrades for your home.", icon: "Hammer", showOnHomepage: true },
  { id: "pur_education", slug: "education", title: "Education", description: "Courses, certifications, fees and learning needs.", icon: "GraduationCap", showOnHomepage: true },
  { id: "pur_travel", slug: "travel", title: "Travel", description: "Domestic or international holidays and trips.", icon: "Plane", showOnHomepage: true },
  { id: "pur_medical", slug: "medical", title: "Medical", description: "Hospital bills, treatments and medical emergencies.", icon: "Stethoscope", showOnHomepage: true },
  { id: "pur_shopping", slug: "shopping", title: "Shopping", description: "Electronics, appliances and big-ticket purchases.", icon: "ShoppingBag", showOnHomepage: true },
  { id: "pur_lifestyle", slug: "lifestyle", title: "Lifestyle", description: "Hobbies, gadgets and lifestyle upgrades.", icon: "Sparkles", showOnHomepage: true },
  { id: "pur_business_personal", slug: "business-personal-needs", title: "Business Personal Needs", description: "Personal funds to support your work or venture.", icon: "Briefcase", showOnHomepage: true },
  { id: "pur_debt_consolidation", slug: "debt-consolidation", title: "Debt Consolidation", description: "Combine existing high-cost debts into one EMI.", icon: "Layers", showOnHomepage: true },
  { id: "pur_other", slug: "other", title: "Other Personal Needs", description: "Any other legitimate personal requirement.", icon: "CircleEllipsis", showOnHomepage: true },
];

const DEMO_KEY = "credupe_ul_demo_state_v1";

type DemoState = {
  mobile?: string;
  application?: any;
  offers?: any[];
  bureau?: any;
  lender?: any;
  handoff?: any;
  journey?: any;
};

function readState(): DemoState {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.sessionStorage.getItem(DEMO_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeState(next: DemoState) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DEMO_KEY, JSON.stringify(next));
  } catch {}
}

function fail(status: number, message: string): never {
  const err: any = new Error(message);
  err.status = status;
  err.messages = [message];
  throw err;
}

const SAMPLE_LENDERS = [
  {
    id: "lnd-hdfc",
    slug: "hdfc-bank",
    name: "HDFC Bank",
    type: "Private Bank",
    processingFee: "2% + GST",
    prepaymentCharges: "Nil after 12 EMIs",
    otherCharges: "Late fee 2% per month on overdue EMI",
    terms: "Indicative terms based on soft credit check. Final sanction subject to lender KYC & income verification.",
    minTenureMonths: 12,
    maxTenureMonths: 60,
  },
  {
    id: "lnd-icici",
    slug: "icici-bank",
    name: "ICICI Bank",
    type: "Private Bank",
    processingFee: "2.25% + GST",
    prepaymentCharges: "3% on principal outstanding",
    otherCharges: "Bounce charges ₹500 per instance",
    terms: "Subject to digital bank statement verification and KYC.",
    minTenureMonths: 12,
    maxTenureMonths: 72,
  },
  {
    id: "lnd-axis",
    slug: "axis-bank",
    name: "Axis Bank",
    type: "Private Bank",
    processingFee: "2% + GST",
    prepaymentCharges: "2% on foreclosure after 6 months",
    otherCharges: "Standard schedule of charges applies",
    terms: "Additional income proof may be requested for higher loan amounts.",
    minTenureMonths: 12,
    maxTenureMonths: 60,
  },
];

function calcEmi(p: number, ratePct: number, n: number) {
  const r = ratePct / 1200;
  return Math.round((p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
}

function buildDetail(s: DemoState) {
  return {
    application: s.application,
    offers: s.offers ?? [],
    bureau: s.bureau ?? null,
    lender: s.lender ?? null,
    handoff: s.handoff ?? null,
  };
}

export const ulDemo = {
  purposes: async () => DEFAULT_PURPOSES,

  lenders: async () => [],

  consentText: async () => ({
    version: "v1.0",
    text: "I authorize Credupe and its RBI-regulated lending partners to access my credit bureau information via a soft pull solely to check eligibility and display indicative loan offers. This inquiry does not impact my credit score.",
  }),

  referral: async (code: string) => ({ partnerCode: code.toUpperCase(), businessName: "Credupe Partner" }),

  trackReferral: async (token: string) => ({ partnerCode: token.toUpperCase(), businessName: "Credupe Partner" }),

  promo: async () => ({ enabled: false }),

  amountRange: async () => ({ minAmountInr: 10000, maxAmountInr: 5000000 }),

  sendOtp: async (mobile: string) => {
    if (!/^[6-9]\d{9}$/.test(mobile)) fail(400, "Enter a valid 10-digit Indian mobile number starting with 6-9.");
    const s = readState();
    writeState({ ...s, mobile });
    return { mobile, expiresInSec: 300, resendAfterSec: 30, devOtp: "123456" };
  },

  verifyOtp: async (mobile: string, code: string) => {
    if (code !== "123456") fail(400, "Invalid OTP. Use test mode OTP 123456.");
    const s = readState();
    writeState({ ...s, mobile });
    return { ok: true, demo: true, mobile };
  },

  createApplication: async (input: { purposeSlug?: string | null; ref?: string | null }) => {
    const s = readState();
    const purposes = await ulDemo.purposes();
    const matched = purposes.find((p) => p.slug === input.purposeSlug);
    const app = {
      id: "demo-ul-app-1",
      applicationNo: "CRP-UL-1001",
      mobile: s.mobile ?? "",
      currentStep: 2,
      status: "DRAFT",
      statusLabel: "Draft",
      purposeId: matched?.id ?? null,
      referralCode: input.ref ?? null,
      isTopup: false,
    };
    const next: DemoState = { ...s, application: app, offers: [], bureau: null, lender: null, handoff: null, journey: null };
    writeState(next);
    return { application: app };
  },

  applications: async () => {
    const s = readState();
    return s.application ? [s.application] : [];
  },

  application: async (id: string) => {
    const s = readState();
    if (!s.application || s.application.id !== id) {
      await ulDemo.createApplication({});
    }
    return buildDetail(readState());
  },

  saveBasic: async (id: string, input: any) => {
    if (!String(input.fullName ?? "").trim()) fail(400, "Full name is required.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.dob ?? ""))) fail(400, "Date of birth is required.");
    if (!/^\S+@\S+\.\S+$/.test(String(input.email ?? ""))) fail(400, "Valid email is required.");
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(input.pan ?? "").toUpperCase())) fail(400, "Enter a valid 10-character PAN (e.g. ABCDE1234F).");
    const s = readState();
    const pan = String(input.pan).toUpperCase();
    const app = {
      ...(s.application ?? { id, applicationNo: "CRP-UL-1001" }),
      fullName: input.fullName.trim(),
      dob: input.dob,
      gender: input.gender || "",
      email: input.email.trim(),
      panMasked: `${pan.slice(0, 2)}******${pan.slice(-2)}`,
      currentStep: Math.max(s.application?.currentStep ?? 2, 3),
    };
    writeState({ ...s, application: app });
    return { application: app };
  },

  saveRequirement: async (id: string, input: any) => {
    if (!Number(input.monthlyIncomeInr)) fail(400, "Net monthly income is required.");
    if (!/^\d{6}$/.test(String(input.pincode ?? ""))) fail(400, "Enter a valid 6-digit PIN code.");
    const s = readState();
    const purposes = await ulDemo.purposes();
    const matched = purposes.find((p) => p.slug === input.purposeSlug);
    const app = {
      ...(s.application ?? { id, applicationNo: "CRP-UL-1001" }),
      amountInr: Number(input.amountInr),
      purposeId: matched?.id ?? s.application?.purposeId ?? null,
      purposeOther: input.purposeOther || "",
      tenureMonths: Number(input.tenureMonths || 36),
      employmentCategory: input.employmentCategory || "SALARIED",
      monthlyIncomeInr: Number(input.monthlyIncomeInr),
      existingEmiInr: Number(input.existingEmiInr || 0),
      preferredEmiInr: input.preferredEmiInr ? Number(input.preferredEmiInr) : null,
      pincode: input.pincode,
      city: input.city || "",
      state: input.state || "",
      currentStep: Math.max(s.application?.currentStep ?? 3, 4),
    };
    writeState({ ...s, application: app });
    return { application: app };
  },

  bureau: async (_id: string, _consentTextVersion: string, continueWithoutScore = false) => {
    const s = readState();
    const app = s.application;
    const amt = Number(app?.amountInr || 300000);
    const tenure = Number(app?.tenureMonths || 36);
    const bureau = continueWithoutScore ? null : { score: 768, category: "Excellent" };
    const offers = [
      {
        id: "off-1",
        eligibility: "ELIGIBLE",
        amountInr: amt,
        rateMinPct: 10.75,
        rateMaxPct: 12.5,
        tenureMonths: tenure,
        emiInr: calcEmi(amt, 11.25, tenure),
        fees: "2% + GST",
        reasons: ["Instant digital approval available", "High income-to-EMI eligibility"],
        lender: SAMPLE_LENDERS[0],
      },
      {
        id: "off-2",
        eligibility: "ELIGIBLE",
        amountInr: amt,
        rateMinPct: 11.25,
        rateMaxPct: 13.75,
        tenureMonths: tenure,
        emiInr: calcEmi(amt, 11.75, tenure),
        fees: "2.25% + GST",
        reasons: ["Zero physical paperwork"],
        lender: SAMPLE_LENDERS[1],
      },
      {
        id: "off-3",
        eligibility: "NEEDS_INFO",
        amountInr: amt,
        rateMinPct: 12.0,
        rateMaxPct: 15.0,
        tenureMonths: tenure,
        emiInr: calcEmi(amt, 12.5, tenure),
        fees: "2% + GST",
        reasons: ["3-month bank statement needed during lender review"],
        lender: SAMPLE_LENDERS[2],
      },
    ];
    const next = { ...s, bureau, offers, application: { ...app, currentStep: 5 } };
    writeState(next);
    return buildDetail(next);
  },

  select: async (_id: string, offerId: string) => {
    const s = readState();
    const offer = (s.offers ?? []).find((o: any) => o.id === offerId) ?? s.offers?.[0];
    const lender = offer?.lender ?? SAMPLE_LENDERS[0];
    const journey = {
      step: 1,
      data: { tenureMonths: offer?.tenureMonths ?? s.application?.tenureMonths ?? 36 },
      completedAt: null,
      agreementId: null,
      selectedOffer: offer,
    };
    const next: DemoState = {
      ...s,
      lender,
      handoff: { mode: "API", lenderReference: "LND-90210", simulated: true },
      journey,
      application: { ...s.application, status: "LENDER_SELECTED", statusLabel: "Lender Selected", currentStep: 6 },
    };
    writeState(next);
    return buildDetail(next);
  },

  withdraw: async () => {
    const s = readState();
    const next = { ...s, application: { ...s.application, status: "CUSTOMER_WITHDRAWN", statusLabel: "Withdrawn" } };
    writeState(next);
    return buildDetail(next);
  },

  dashboard: async () => {
    const s = readState();
    return { applications: s.application ? [s.application] : [] };
  },

  lenderJourney: async () => {
    const s = readState();
    const app = s.application ?? {};
    const lender = s.lender ?? SAMPLE_LENDERS[0];
    const offer = s.journey?.selectedOffer ?? s.offers?.[0];
    const fullName = String(app.fullName || "Applicant User").trim();
    const parts = fullName.split(/\s+/);
    const firstName = parts[0] || "";
    const lastName = parts.slice(1).join(" ") || "";
    const journey = s.journey ?? { step: 1, data: { tenureMonths: app.tenureMonths || 36 } };
    return {
      applicationNo: app.applicationNo ?? "CRP-UL-1001",
      lender,
      bureau: s.bureau ?? { score: 768, category: "Excellent" },
      plan: {
        amountInr: offer?.amountInr ?? app.amountInr ?? 300000,
        ratePct: offer?.rateMinPct ?? 11.25,
        tenureMonths: offer?.tenureMonths ?? app.tenureMonths ?? 36,
        minTenureMonths: lender.minTenureMonths ?? 12,
        maxTenureMonths: lender.maxTenureMonths ?? 60,
      },
      prefill: {
        firstName,
        lastName,
        dob: app.dob ?? "",
        gender: app.gender ?? "",
        email: app.email ?? "",
        pan: app.panMasked ? "ABCDE1234F" : "",
        employment: app.employmentCategory ?? "SALARIED",
        pincode: app.pincode ?? "",
        city: app.city ?? "",
        state: app.state ?? "",
      },
      journey,
    };
  },

  saveLenderJourney: async (_id: string, step: number, data: Record<string, unknown>) => {
    const s = readState();
    const journey = { ...(s.journey ?? {}), step, data };
    writeState({ ...s, journey });
    return journey;
  },

  completeLenderJourney: async () => {
    const s = readState();
    const journey = {
      ...(s.journey ?? {}),
      step: 6,
      completedAt: new Date().toISOString(),
      agreementId: "AGR-CRP-2026-001",
    };
    const next = {
      ...s,
      journey,
      application: { ...s.application, status: "SUBMITTED_TO_LENDER", statusLabel: "Submitted to Lender" },
    };
    writeState(next);
    return journey;
  },
};
