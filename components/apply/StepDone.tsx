import { useState } from "react";
import { CheckCircle2, ExternalLink, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import LenderJourneyModal from "@/components/apply/lender-journey/LenderJourneyModal";

const StepDone = ({ detail }: { detail: any }) => {
  const h = detail.handoff;
  const lender = detail.lender?.name ?? "your lender";
  const [open, setOpen] = useState(!!detail.lender);
  const navigate = useNavigate();
  return (
    <div className="text-center py-6 space-y-4" data-testid="step-done">
      <CheckCircle2 className="w-14 h-14 text-primary mx-auto" />
      <h2 className="text-2xl font-bold text-foreground">Your application is with {lender}</h2>
      <p className="text-sm text-muted-foreground max-w-lg mx-auto">
        Application ID <b data-testid="done-application-no">{detail.application.applicationNo}</b>
        {h?.lenderReference && <> · Lender reference <b data-testid="done-lender-ref">{h.lenderReference}</b></>}
      </p>
      {detail.lender && (
        <button onClick={() => setOpen(true)} data-testid="done-start-lender-journey"
          className="inline-flex items-center gap-2 h-12 px-7 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity">
          Continue your {lender} journey <ArrowRight className="w-4 h-4" />
        </button>
      )}
      {open && <LenderJourneyModal applicationId={detail.application.id} onClose={() => setOpen(false)} onComplete={() => navigate(`/customer-dashboard?completed=${detail.application.id}`)} />}
      {h?.mode === "REDIRECT" && h.redirectUrl && (
        <a href={h.redirectUrl} target="_blank" rel="noreferrer" data-testid="done-continue-lender-btn"
          className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90">
          Continue on {lender}'s website <ExternalLink className="w-4 h-4" />
        </a>
      )}
      {h?.mode === "MANUAL" && <p className="text-sm text-foreground">Our team will transfer your application to {lender} securely and share the next steps.</p>}
      {h?.mode === "API" && <p className="text-sm text-foreground">{lender} will contact you to complete income, address and document verification digitally.</p>}
      {h?.simulated && <p className="text-xs text-amber-600" data-testid="done-simulated-note">Test mode: this lender handoff is simulated.</p>}
      <p className="text-xs text-muted-foreground max-w-lg mx-auto">Employment & income details, documents, KYC, approval, e-sign and disbursement happen on the lender's platform. Track status from your dashboard.</p>
      <Link to="/customer-dashboard" className="inline-flex text-sm font-semibold text-primary" data-testid="done-dashboard-link">Go to my dashboard →</Link>
    </div>
  );
};

export default StepDone;
