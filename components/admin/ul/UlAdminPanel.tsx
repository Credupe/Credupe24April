import type React from "react";
import { BarChart3, FileText, Landmark, Tags, Users, Handshake, Wallet } from "lucide-react";
import UlOverview from "./UlOverview";
import UlApplications from "./UlApplications";
import { UlLenders, UlPurposes, UlUsers } from "./UlConfig";
import { UlPartners, UlCommissions } from "./UlPartners";

export const UL_ADMIN_TABS = [
  { key: "ul-overview", label: "Overview & MIS", icon: BarChart3 },
  { key: "ul-applications", label: "Applications", icon: FileText },
  { key: "ul-lenders", label: "Lenders", icon: Landmark },
  { key: "ul-purposes", label: "Loan Purposes", icon: Tags },
  { key: "ul-partners", label: "Partners", icon: Handshake },
  { key: "ul-commissions", label: "Commissions & Payouts", icon: Wallet },
  { key: "ul-users", label: "Users & Roles", icon: Users },
];

const PANELS: Record<string, React.ComponentType> = {
  "ul-overview": UlOverview, "ul-applications": UlApplications, "ul-lenders": UlLenders, "ul-purposes": UlPurposes,
  "ul-partners": UlPartners, "ul-commissions": UlCommissions, "ul-users": UlUsers,
};

const UlAdminPanel = ({ tab }: { tab: string }) => {
  const Panel = PANELS[tab];
  return Panel ? <div className="relative"><Panel /></div> : null;
};

export default UlAdminPanel;
