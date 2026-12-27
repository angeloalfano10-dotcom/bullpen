import type { Metadata } from "next";
import { DashboardOverview } from "@/components/dashboard";

export const metadata: Metadata = {
  title: "Today",
  description:
    "Your daily morning brief, first-dollar milestones, quick approvals, and verified results.",
};

export default function DashboardPage() {
  return <DashboardOverview />;
}
