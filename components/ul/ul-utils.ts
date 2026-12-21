import { Heart, Hammer, GraduationCap, Plane, Stethoscope, ShoppingBag, Sparkles, Briefcase, Layers, CircleEllipsis, Wallet, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { Heart, Hammer, GraduationCap, Plane, Stethoscope, ShoppingBag, Sparkles, Briefcase, Layers, CircleEllipsis };

export const purposeIcon = (name?: string | null): LucideIcon => (name && ICONS[name]) || Wallet;
export const PURPOSE_ICON_NAMES = Object.keys(ICONS);

export const formatINR = (n?: number | null) => (n == null ? "—" : `₹${Math.round(n).toLocaleString("en-IN")}`);

export const STATUS_TONE: Record<string, string> = {
  DISBURSED: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  APPROVED: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  REJECTED: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  CUSTOMER_WITHDRAWN: "bg-muted text-muted-foreground",
};
export const statusTone = (s: string) => STATUS_TONE[s] ?? "bg-primary/10 text-primary";

export const TIMELINE = [
  { label: "Submitted", statuses: ["APPLICATION_STARTED", "DETAILS_SUBMITTED"] },
  { label: "Bureau Check", statuses: ["BUREAU_CHECK_PENDING", "BUREAU_CHECK_COMPLETED"] },
  { label: "Lender Matching", statuses: ["ELIGIBILITY_COMPLETED", "LENDER_SELECTED"] },
  { label: "Lender Application", statuses: ["LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING"] },
  { label: "Underwriting", statuses: ["UNDER_REVIEW", "REJECTED"] },
  { label: "Approval", statuses: ["APPROVED"] },
  { label: "Disbursement", statuses: ["DISBURSED"] },
];
export const timelineIndex = (status: string) => Math.max(0, TIMELINE.findIndex((t) => t.statuses.includes(status)));

export const UL_STATUS_OPTIONS = [
  "APPLICATION_STARTED", "DETAILS_SUBMITTED", "BUREAU_CHECK_PENDING", "BUREAU_CHECK_COMPLETED", "ELIGIBILITY_COMPLETED",
  "LENDER_SELECTED", "LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED",
  "REJECTED", "DISBURSED", "CUSTOMER_WITHDRAWN",
];
export const humanize = (s?: string | null) => (s ? s.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—");

/** Resolves the dashboard route for an ADMIN user from `adminRole` or demo credential email. */
export const adminDashboardPath = (email?: string | null, adminRole?: string | null): string => {
  const e = email?.toLowerCase();
  if (adminRole === "EMPLOYEE" || (!adminRole && e === "employee@credupe.local")) return "/employee-dashboard";
  if (adminRole === "OPERATIONS" || (!adminRole && e === "ops@credupe.local")) return "/operations-dashboard";
  return "/admin-dashboard";
};
