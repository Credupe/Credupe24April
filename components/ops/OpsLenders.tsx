import { useEffect, useState } from "react";
import { Landmark, Save, Loader2 } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR } from "@/components/ul/ul-utils";

const LenderRow = ({ l, onSaved }: { l: any; onSaved: () => void }) => {
  const [min, setMin] = useState(l.minAmountInr ?? "");
  const [max, setMax] = useState(l.maxAmountInr ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { toast } = useToast();
  const dirty = String(min) !== String(l.minAmountInr ?? "") || String(max) !== String(l.maxAmountInr ?? "");
  const save = async () => {
    setBusy(true); setErr("");
    try { await credupeApi.ops.setLenderLimits(l.id, Number(min), Number(max)); toast({ title: `${l.name} loan limits updated` }); onSaved(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const inp = "h-10 w-40 px-3 rounded-lg border border-border bg-background text-sm";
  return (
    <tr className="border-t border-border align-top" data-testid={`ops-lender-${l.id}`}>
      <td className="py-3 pr-4"><p className="font-medium">{l.name}</p><p className="text-xs text-muted-foreground">{l.lenderType}{l.active && l.ulEnabled ? " · Live" : " · Inactive"}</p></td>
      <td className="py-3 pr-4"><input type="number" min={1} className={inp} value={min} onChange={(e) => setMin(e.target.value)} data-testid={`ops-lender-min-${l.id}`} /><p className="text-[11px] text-muted-foreground mt-1">{min ? formatINR(Number(min)) : "Not set"}</p></td>
      <td className="py-3 pr-4"><input type="number" min={1} className={inp} value={max} onChange={(e) => setMax(e.target.value)} data-testid={`ops-lender-max-${l.id}`} /><p className="text-[11px] text-muted-foreground mt-1">{max ? formatINR(Number(max)) : "Not set"}</p></td>
      <td className="py-3">
        <button disabled={!dirty || busy || !min || !max} onClick={save} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-40" data-testid={`ops-lender-save-${l.id}`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Save</button>
        {err && <p className="text-xs text-destructive mt-1 max-w-[200px]" data-testid={`ops-lender-error-${l.id}`}>{err}</p>}
      </td>
    </tr>
  );
};

export const OpsLenders = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const load = () => credupeApi.ops.lenders().then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  return (
    <div className="bg-card border border-border rounded-2xl p-5 shadow-sm" data-testid="ops-lenders">
      <p className="font-semibold flex items-center gap-2"><Landmark className="w-5 h-5 text-primary" />Lender management — loan amount limits</p>
      <p className="text-sm text-muted-foreground mt-1 mb-4">Customers only see lenders whose minimum and maximum loan amount covers the amount they request.</p>
      {err && <p className="text-sm text-destructive" data-testid="ops-lenders-error">{err}</p>}
      {!rows && !err && <p className="text-sm text-muted-foreground">Loading…</p>}
      {rows && (rows.length ? (
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-xs text-muted-foreground text-left"><tr><th className="py-2 pr-4 font-medium">Lender</th><th className="pr-4 font-medium">Minimum loan amount (₹)</th><th className="pr-4 font-medium">Maximum loan amount (₹)</th><th /></tr></thead>
          <tbody>{rows.map((l) => <LenderRow key={`${l.id}-${l.minAmountInr}-${l.maxAmountInr}`} l={l} onSaved={load} />)}</tbody></table></div>
      ) : <p className="text-sm text-muted-foreground" data-testid="ops-lenders-empty">No lenders configured yet.</p>)}
    </div>
  );
};
