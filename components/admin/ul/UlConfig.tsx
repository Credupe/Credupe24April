import { useEffect, useState } from "react";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { PURPOSE_ICON_NAMES } from "@/components/ul/ul-utils";
import { Table, selCls } from "./UlOverview";

const NUM = ["minAmountInr", "maxAmountInr", "minRatePct", "maxRatePct", "minTenureMonths", "maxTenureMonths", "minCibilScore", "minMonthlyIncomeInr", "minAge", "maxAge", "maxFoirPct", "bureauValidityDays"];
const TXT = ["processingFee", "prepaymentCharges", "otherCharges", "terms", "redirectUrlTemplate", "apiEndpoint", "webhookSecret"];
const LIST = ["employmentTypes", "allowedStates", "allowedPincodePrefixes"];

const LenderForm = ({ lender, onSaved }: { lender: any; onSaved: () => void }) => {
  const [l, setL] = useState<any>(lender ?? { name: "", integrationMode: "MANUAL", lenderType: "NBFC", active: true, ulEnabled: true, ulConfig: { realtimeOffers: true } });
  const { toast } = useToast();
  const cfg = l.ulConfig ?? {};
  const setCfg = (k: string, v: any) => setL({ ...l, ulConfig: { ...cfg, [k]: v } });
  const save = async () => {
    try { lender ? await credupeApi.ulAdmin.updateLender(lender.id, l) : await credupeApi.ulAdmin.createLender(l); toast({ title: "Lender saved" }); onSaved(); }
    catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
  };
  return (
    <div className="border border-border rounded-xl p-4 space-y-3 bg-background" data-testid="lender-form">
      <div className="grid md:grid-cols-4 gap-2">
        <input className={selCls} placeholder="Lender name" value={l.name} onChange={(e) => setL({ ...l, name: e.target.value })} data-testid="lender-name-input" />
        <input className={selCls} placeholder="Logo URL" value={l.logoUrl ?? ""} onChange={(e) => setL({ ...l, logoUrl: e.target.value })} />
        <select className={selCls} value={l.lenderType ?? "NBFC"} onChange={(e) => setL({ ...l, lenderType: e.target.value })}><option>BANK</option><option>NBFC</option></select>
        <select className={selCls} value={l.integrationMode} onChange={(e) => setL({ ...l, integrationMode: e.target.value })} data-testid="lender-integration-select"><option value="API">API</option><option value="REDIRECT">Redirect / Deep link</option><option value="MANUAL">Assisted / Manual</option></select>
      </div>
      <div className="grid md:grid-cols-4 gap-2">
        {NUM.map((k) => <input key={k} className={selCls} placeholder={k} title={k} value={cfg[k] ?? ""} onChange={(e) => setCfg(k, e.target.value === "" ? undefined : Number(e.target.value))} data-testid={`lender-cfg-${k}`} />)}
        {LIST.map((k) => <input key={k} className={selCls} placeholder={`${k} (comma separated)`} title={k} value={(cfg[k] ?? []).join(",")} onChange={(e) => setCfg(k, e.target.value ? e.target.value.split(",").map((s) => s.trim()).filter(Boolean) : undefined)} />)}
        {TXT.map((k) => <input key={k} className={selCls} placeholder={k} title={k} value={cfg[k] ?? ""} onChange={(e) => setCfg(k, e.target.value || undefined)} />)}
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex gap-2"><input type="checkbox" checked={!!l.active} onChange={(e) => setL({ ...l, active: e.target.checked })} /> Active</label>
        <label className="flex gap-2"><input type="checkbox" checked={!!l.ulEnabled} onChange={(e) => setL({ ...l, ulEnabled: e.target.checked })} /> Live on marketplace</label>
        <label className="flex gap-2"><input type="checkbox" checked={cfg.realtimeOffers !== false} onChange={(e) => setCfg("realtimeOffers", e.target.checked)} /> Show real-time indicative offers</label>
        <label className="flex gap-2"><input type="checkbox" checked={!!cfg.autoRejectBelowScore} onChange={(e) => setCfg("autoRejectBelowScore", e.target.checked)} /> Lender policy: reject below score cut-off</label>
      </div>
      <button onClick={save} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="lender-save-btn">Save lender</button>
    </div>
  );
};

export const UlLenders = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [edit, setEdit] = useState<any>(undefined);
  const load = () => credupeApi.ulAdmin.lenders().then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  return (
    <div className="space-y-4" data-testid="admin-ul-lenders">
      <div className="flex justify-between"><h2 className="text-lg font-bold">Lender Management</h2><button onClick={() => setEdit(null)} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="lender-add-btn">Add lender</button></div>
      {edit !== undefined && <LenderForm key={edit?.id ?? "new"} lender={edit} onSaved={() => { setEdit(undefined); load(); }} />}
      <Table testId="admin-lenders-table" head={["Lender", "Type", "Integration", "Amount", "Rate", "Min score", "Live", "Active", ""]}
        rows={rows.map((l) => [l.name, l.lenderType, l.integrationMode, `${l.ulConfig.minAmountInr ?? "—"} – ${l.ulConfig.maxAmountInr ?? "—"}`, `${l.ulConfig.minRatePct ?? "—"}–${l.ulConfig.maxRatePct ?? "—"}%`, l.ulConfig.minCibilScore ?? "—", l.ulEnabled ? "Yes" : "No", l.active ? "Yes" : "No",
          <button className="text-primary text-xs font-semibold" onClick={() => setEdit(l)} data-testid={`lender-edit-${l.slug}`}>Edit</button>])} />
    </div>
  );
};

const PromoEditor = () => {
  const [p, setP] = useState<any>(null);
  const { toast } = useToast();
  useEffect(() => { credupeApi.ulAdmin.getSetting("promo_banner").then(setP).catch(() => {}); }, []);
  if (!p) return null;
  const save = async () => { try { await credupeApi.ulAdmin.putSetting("promo_banner", { ...p, title: p.title || `Get a Personal Loan at Interest Rates Starting from ${p.ratePct}% p.a.` }); toast({ title: "Promo banner saved" }); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  return (
    <div className="border border-border rounded-xl p-4 space-y-2 bg-background" data-testid="promo-editor">
      <p className="font-semibold text-sm">Customer dashboard promo banner</p>
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!p.enabled} onChange={(e) => setP({ ...p, enabled: e.target.checked })} data-testid="promo-enabled" /> Enabled</label>
        <input className={`${selCls} w-24`} placeholder="Rate %" value={p.ratePct ?? ""} onChange={(e) => setP({ ...p, ratePct: e.target.value, title: `Get a Personal Loan at Interest Rates Starting from ${e.target.value}% p.a.` })} data-testid="promo-rate" />
        <input className={`${selCls} flex-1 min-w-[280px]`} value={p.title ?? ""} onChange={(e) => setP({ ...p, title: e.target.value })} data-testid="promo-title" />
      </div>
      <input className={`${selCls} w-full`} value={(p.benefits ?? []).join(", ")} onChange={(e) => setP({ ...p, benefits: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="Benefits, comma separated" />
      <input className={`${selCls} w-full`} value={p.disclaimer ?? ""} onChange={(e) => setP({ ...p, disclaimer: e.target.value })} placeholder="Disclaimer" />
      <button onClick={save} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="promo-save">Save banner</button>
    </div>
  );
};

export const UlPurposes = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [n, setN] = useState({ title: "", description: "", icon: "Sparkles", displayOrder: 20 });
  const { toast } = useToast();
  const load = () => credupeApi.ulAdmin.purposes().then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  const upd = async (id: string, body: any) => { await credupeApi.ulAdmin.updatePurpose(id, body); load(); };
  const add = async () => { try { await credupeApi.ulAdmin.createPurpose(n); setN({ ...n, title: "", description: "" }); load(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  return (
    <div className="space-y-4" data-testid="admin-ul-purposes">
      <PromoEditor />
      <h2 className="text-lg font-bold">Loan Purpose Management</h2>
      <p className="text-sm text-muted-foreground">Purposes classify needs only — all purposes share the single application journey.</p>
      <div className="flex flex-wrap gap-2">
        <input className={selCls} placeholder="Title" value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} data-testid="purpose-title-input" />
        <input className={`${selCls} w-72`} placeholder="Description" value={n.description} onChange={(e) => setN({ ...n, description: e.target.value })} />
        <select className={selCls} value={n.icon} onChange={(e) => setN({ ...n, icon: e.target.value })}>{PURPOSE_ICON_NAMES.map((i) => <option key={i}>{i}</option>)}</select>
        <button onClick={add} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="purpose-add-btn">Add purpose</button>
      </div>
      <Table testId="admin-purposes-table" head={["Order", "Title", "Description", "Icon", "Active", "Homepage"]}
        rows={rows.map((p) => [
          <input className={`${selCls} w-16`} defaultValue={p.displayOrder} onBlur={(e) => upd(p.id, { displayOrder: e.target.value })} />, p.title,
          <input className={`${selCls} w-72`} defaultValue={p.description ?? ""} onBlur={(e) => upd(p.id, { description: e.target.value })} />,
          <select className={selCls} value={p.icon ?? ""} onChange={(e) => upd(p.id, { icon: e.target.value })}>{PURPOSE_ICON_NAMES.map((i) => <option key={i}>{i}</option>)}</select>,
          <input type="checkbox" checked={p.isActive} onChange={(e) => upd(p.id, { isActive: e.target.checked })} data-testid={`purpose-active-${p.slug}`} />,
          <input type="checkbox" checked={p.showOnHomepage} onChange={(e) => upd(p.id, { showOnHomepage: e.target.checked })} />])} />
    </div>
  );
};

export const UlUsers = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [n, setN] = useState({ email: "", password: "", adminRole: "OPERATIONS" });
  const { toast } = useToast();
  const load = () => credupeApi.ulAdmin.users().then(setRows).catch((e) => toast({ title: e.message, variant: "destructive" }));
  useEffect(() => { load(); credupeApi.ulAdmin.me().then((m) => setRoles(m.roles)).catch(() => {}); /* eslint-disable-next-line */ }, []);
  const add = async () => { try { await credupeApi.ulAdmin.createUser(n); setN({ ...n, email: "", password: "" }); load(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  return (
    <div className="space-y-4" data-testid="admin-ul-users">
      <h2 className="text-lg font-bold">Users & Roles</h2>
      <p className="text-sm text-muted-foreground">PAN, bureau and other sensitive data are visible only to Super Admin and Operations.</p>
      <div className="flex flex-wrap gap-2">
        <input className={selCls} placeholder="Email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} data-testid="admin-user-email" />
        <input className={selCls} type="password" placeholder="Password (min 8)" value={n.password} onChange={(e) => setN({ ...n, password: e.target.value })} data-testid="admin-user-password" />
        <select className={selCls} value={n.adminRole} onChange={(e) => setN({ ...n, adminRole: e.target.value })}>{roles.map((r) => <option key={r}>{r}</option>)}</select>
        <button onClick={add} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="admin-user-add-btn">Add admin user</button>
      </div>
      <Table testId="admin-users-table" head={["Email", "Role", "Active", "Last login"]}
        rows={rows.map((u) => [u.email,
          <select className={selCls} value={u.adminRole} onChange={async (e) => { try { await credupeApi.ulAdmin.updateUser(u.id, { adminRole: e.target.value }); load(); } catch (er: any) { toast({ title: er.message, variant: "destructive" }); } }}>{roles.map((r) => <option key={r}>{r}</option>)}</select>,
          <input type="checkbox" checked={u.isActive} onChange={async (e) => { try { await credupeApi.ulAdmin.updateUser(u.id, { isActive: e.target.checked }); load(); } catch (er: any) { toast({ title: er.message, variant: "destructive" }); } }} />, u.lastLoginAt ?? "—"])} />
    </div>
  );
};
