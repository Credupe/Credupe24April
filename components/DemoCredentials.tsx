import { KeyRound } from "lucide-react";

export type DemoAccount = { owner: string; login: string; password?: string; note?: string };

export const ADMIN_PARTNER_ACCOUNTS: DemoAccount[] = [
  { owner: "Super Admin", login: "admin@credupe.local", password: "Admin@12345" },
  { owner: "Operations Admin", login: "ops@credupe.local", password: "Admin@12345" },
  { owner: "Employee", login: "employee@credupe.local", password: "Employee@123" },
  { owner: "Partner (CRP000001)", login: "p1@example.com", password: "Partner@123" },
];
export const CUSTOMER_ACCOUNT: DemoAccount = { owner: "Customer", login: "Any 10-digit mobile at Apply Now", note: "OTP 123456 (test mode)" };

const DemoCredentials = ({ accounts, onPick }: { accounts: DemoAccount[]; onPick?: (a: DemoAccount) => void }) => {
  if (process.env.NEXT_PUBLIC_HIDE_DEMO_CREDENTIALS === "true") return null;
  return (
    <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4 text-xs" data-testid="demo-credentials">
      <p className="flex items-center gap-2 font-semibold text-foreground mb-2"><KeyRound className="w-3.5 h-3.5 text-primary" /> Login credentials</p>
      <div className="space-y-1.5">
        {accounts.map((a) => (
          <div key={a.owner} className="flex flex-wrap items-center gap-x-3 gap-y-0.5" data-testid={`demo-cred-${a.owner.split(" ")[0].toLowerCase()}`}>
            <span className="font-medium text-foreground min-w-[130px]">{a.owner}</span>
            <code className="text-muted-foreground">{a.login}{a.password ? ` · ${a.password}` : ""}{a.note ? ` · ${a.note}` : ""}</code>
            {onPick && a.password && (
              <button type="button" onClick={() => onPick(a)} className="text-primary font-semibold hover:underline" data-testid={`demo-cred-use-${a.owner.split(" ")[0].toLowerCase()}`}>Use</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default DemoCredentials;
