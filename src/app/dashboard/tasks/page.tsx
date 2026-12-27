import type { Metadata } from "next";
import { TasksWorkspace } from "@/components/tasks";

export const metadata: Metadata = {
  title: "Activity",
  description:
    "Searchable timeline of every verified result, running task, and 100% auto-refunded action.",
};

export default function TasksPage() {
  return <TasksWorkspace />;
}
