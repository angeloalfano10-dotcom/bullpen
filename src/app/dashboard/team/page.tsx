import type { Metadata } from "next";
import { TeamWorkspace } from "@/components/team";

export const metadata: Metadata = {
  title: "Team",
  description:
    "Manage your 6 AI employees — chat directly, adjust scheduled shifts, and set daily credit caps.",
};

export default function TeamPage() {
  return <TeamWorkspace />;
}
