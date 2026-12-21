import { field } from "./lj-utils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = Array.from({ length: 60 }, (_, i) => new Date().getFullYear() - 18 - i);

export const DobSelect = ({ value, onChange, testid }: { value: string; onChange: (v: string) => void; testid: string }) => {
  const [y, m, d] = (value || "--").split("-");
  const set = (ny: string, nm: string, nd: string) => onChange(`${ny}-${nm}-${nd}`);
  return (
    <div className="grid grid-cols-3 gap-2" data-testid={testid}>
      <select className={field} value={d ?? ""} onChange={(e) => set(y, m, e.target.value)} data-testid={`${testid}-day`}>
        <option value="">DD</option>{Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((v) => <option key={v} value={v}>{Number(v)}</option>)}
      </select>
      <select className={field} value={m ?? ""} onChange={(e) => set(y, e.target.value, d)} data-testid={`${testid}-month`}>
        <option value="">MM</option>{MONTHS.map((l, i) => <option key={l} value={String(i + 1).padStart(2, "0")}>{l}</option>)}
      </select>
      <select className={field} value={y ?? ""} onChange={(e) => set(e.target.value, m, d)} data-testid={`${testid}-year`}>
        <option value="">YYYY</option>{YEARS.map((v) => <option key={v} value={String(v)}>{v}</option>)}
      </select>
    </div>
  );
};

export const Label = ({ children, tag }: { children: React.ReactNode; tag?: string }) => (
  <label className="block text-sm font-medium text-foreground mb-1.5">{children}{tag && <span className="ml-2 text-xs font-semibold text-emerald-600">{tag}</span>}</label>
);
