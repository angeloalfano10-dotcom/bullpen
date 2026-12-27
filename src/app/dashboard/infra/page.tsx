import { ToastProvider } from "@/components/ui";
import { InfraWorkspace } from "@/components/infra";

export default function InfraPage() {
  return (
    <ToastProvider>
      <InfraWorkspace />
    </ToastProvider>
  );
}
