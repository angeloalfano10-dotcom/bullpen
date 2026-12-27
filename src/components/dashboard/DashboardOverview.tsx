"use client";

import * as React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import { Button, Skeleton, ToastProvider, useToast } from "@/components/ui";
import { FirstDollarBar } from "./FirstDollarBar";
import { MorningNoteCard } from "./MorningNoteCard";
import { HonestPivotCard } from "./HonestPivotCard";
import { ApprovalStack } from "./ApprovalStack";
import { DoneWhileYouSlept } from "./DoneWhileYouSlept";
import { CommandBar } from "./CommandBar";
import type {
  Agent,
  ApprovalCard,
  Company,
  FirstDollarMilestone,
  MorningNote,
  PivotCard,
  Task,
} from "@/types/polsia";

interface CompanyDetailsPayload extends Company {
  agents?: Agent[];
  tasks?: Task[];
  approvals?: ApprovalCard[];
  milestones?: FirstDollarMilestone[];
  morningNote?: MorningNote | null;
  pivotCards?: PivotCard[];
}

function unwrap<T>(json: unknown): T {
  if (json && typeof json === "object" && "data" in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

function TodaySkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton rounded="lg" className="h-24 w-full" />
      <Skeleton rounded="lg" className="h-28 w-full" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <Skeleton rounded="lg" className="h-40 w-full" />
          <Skeleton rounded="lg" className="h-40 w-full" />
        </div>
        <div className="lg:col-span-4">
          <Skeleton rounded="lg" className="h-72 w-full" />
        </div>
      </div>
      <Skeleton rounded="lg" className="h-24 w-full" />
    </div>
  );
}

function DashboardOverviewInner() {
  const { toast } = useToast();
  const commandInputRef = React.useRef<HTMLInputElement>(null);

  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [approvals, setApprovals] = React.useState<ApprovalCard[]>([]);
  const [milestones, setMilestones] = React.useState<FirstDollarMilestone[]>([]);
  const [morningNote, setMorningNote] = React.useState<MorningNote | null>(null);
  const [pivotCards, setPivotCards] = React.useState<PivotCard[]>([]);

  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submittingCommand, setSubmittingCommand] = React.useState(false);
  const [busyApprovalId, setBusyApprovalId] = React.useState<string | null>(null);
  const [busyPivot, setBusyPivot] = React.useState(false);

  const fetchToday = React.useCallback(
    async (companyIdOverride?: string, isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      try {
        setError(null);
        const companiesRes = await fetch("/api/companies", { cache: "no-store" });
        if (!companiesRes.ok) {
          throw new Error(`Could not load your business (${companiesRes.status})`);
        }
        const companiesRaw = unwrap<unknown>(await companiesRes.json());
        const companyList: Company[] = Array.isArray(companiesRaw)
          ? (companiesRaw as Company[])
          : [];
        setCompanies(companyList);

        const resolvedCompanyId =
          companyIdOverride ||
          (companyList.some((c) => c.id === activeCompanyId)
            ? activeCompanyId
            : companyList[0]?.id ?? "");

        if (resolvedCompanyId && resolvedCompanyId !== activeCompanyId) {
          setActiveCompanyId(resolvedCompanyId);
        }

        if (resolvedCompanyId) {
          const detailsRes = await fetch(
            `/api/companies?id=${encodeURIComponent(resolvedCompanyId)}&include=details`,
            { cache: "no-store" }
          );
          if (detailsRes.ok) {
            const details = unwrap<CompanyDetailsPayload>(await detailsRes.json());
            setAgents(Array.isArray(details.agents) ? details.agents : []);
            setTasks(Array.isArray(details.tasks) ? details.tasks : []);
            setApprovals(Array.isArray(details.approvals) ? details.approvals : []);
            setMilestones(Array.isArray(details.milestones) ? details.milestones : []);
            setMorningNote(details.morningNote ?? null);
            setPivotCards(Array.isArray(details.pivotCards) ? details.pivotCards : []);
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong loading Today."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeCompanyId]
  );

  React.useEffect(() => {
    void fetchToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCompany =
    companies.find((c) => c.id === activeCompanyId) ?? companies[0] ?? null;

  const agentsById = React.useMemo(() => {
    const map: Record<string, Agent> = {};
    for (const a of agents) map[a.id] = a;
    return map;
  }, [agents]);

  const pendingApprovalsCount = approvals.filter(
    (a) => a.status === "pending"
  ).length;

  const activePivot =
    pivotCards.find((p) => p.status === "suggested") ?? null;

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain || c.domain,
    plan: c.subscriptionTier
      ? c.subscriptionTier.charAt(0).toUpperCase() + c.subscriptionTier.slice(1)
      : undefined,
    credits: c.creditBalance,
  }));

  const handleSelectCompany = (id: string) => {
    setActiveCompanyId(id);
    void fetchToday(id, true);
  };

  const handleQuickFocus = () => {
    commandInputRef.current?.focus();
    commandInputRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const handleApprovalDecision = async (
    approvalId: string,
    decision: "approved" | "rejected" | "edited",
    options?: { proposedAction?: string; userNote?: string }
  ) => {
    setBusyApprovalId(approvalId);
    try {
      const action =
        decision === "rejected"
          ? "skip"
          : decision === "edited"
            ? "edit"
            : "approve";
      const res = await fetch("/api/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: approvalId,
          action,
          status: decision,
          proposedAction: options?.proposedAction,
          userNote: options?.userNote,
        }),
      });

      const body = (await res.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!res.ok) {
        throw new Error(body?.error || "Could not update decision.");
      }

      toast({
        variant: decision === "rejected" ? "default" : "success",
        title:
          decision === "rejected"
            ? "Skipped — $0 spent"
            : decision === "edited"
              ? "Updated & approved"
              : "Approved",
        description:
          body?.message ||
          (decision === "rejected"
            ? "No credits were used."
            : "Your team is working on it. The draft will show in Activity."),
      });

      await fetchToday(activeCompany?.id, true);
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not save decision",
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handlePivotAction = async (
    pivot: PivotCard,
    nextStatus: "accepted" | "dismissed"
  ) => {
    if (!activeCompany) return;
    setBusyPivot(true);
    try {
      const res = await fetch("/api/companies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeCompany.id,
          pivotCardId: pivot.id,
          pivotStatus: nextStatus,
        }),
      });
      if (!res.ok) {
        throw new Error("Could not update suggestion.");
      }

      if (nextStatus === "accepted") {
        await fetch("/api/approvals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyId: activeCompany.id,
            agentId:
              agents.find((a) => a.role === "growth")?.id ?? agents[0]?.id,
            type: "outreach",
            title: pivot.title,
            what: pivot.suggestedOffer,
            why: pivot.reason,
            proposedAction: pivot.suggestedOffer,
            costLabel: "1 credit · $0 spend",
            estimatedCreditCost: 1,
          }),
        });
        toast({
          variant: "success",
          title: "Offer tweak queued",
          description: "Maya added a fresh approval card with the new offer.",
        });
      } else {
        toast({
          variant: "default",
          title: "Keeping current offer",
          description: "Elena & John will check back after the next outreach batch.",
        });
      }

      await fetchToday(activeCompany.id, true);
    } catch (err) {
      toast({
        variant: "error",
        title: "Update failed",
        description:
          err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBusyPivot(false);
    }
  };

  const handleCommandSubmit = async (message: string) => {
    if (!activeCompany) return;
    setSubmittingCommand(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: activeCompany.id,
          channel: "web",
          content: message,
        }),
      });

      const body = (await res.json().catch(() => null)) as {
        error?: string;
        data?: { agentMessage?: { content?: string } };
      } | null;

      if (!res.ok) {
        throw new Error(body?.error || "Could not send your request.");
      }

      const reply = body?.data?.agentMessage?.content;
      toast({
        variant: "success",
        title: "Sent to your team",
        description: reply
          ? reply.slice(0, 140)
          : "Elena queued your request for review.",
      });

      await fetchToday(activeCompany.id, true);
    } catch (err) {
      toast({
        variant: "error",
        title: "Request failed",
        description:
          err instanceof Error ? err.message : "Could not reach your team.",
      });
    } finally {
      setSubmittingCommand(false);
    }
  };

  const subtitle = activeCompany
    ? `${activeCompany.tagline || "Your business at a glance"} · ${activeCompany.customDomain || activeCompany.domain}`
    : "Your morning brief and quick decisions.";

  return (
    <AppShell
      title="Today"
      subtitle={subtitle}
      companies={shellCompanies}
      activeCompanyId={activeCompany?.id}
      onSelectCompany={handleSelectCompany}
      credits={activeCompany?.creditBalance}
      pendingApprovals={pendingApprovalsCount}
      onQuickAction={handleQuickFocus}
      headerActions={
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void fetchToday(activeCompany?.id, true)}
        >
          Refresh
        </Button>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => void fetchToday(activeCompany?.id, true)}
          >
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <TodaySkeleton />
      ) : (
        <div className="space-y-6">
          <FirstDollarBar milestones={milestones} />

          <MorningNoteCard
            note={morningNote}
            companyName={activeCompany?.name}
          />

          <HonestPivotCard
            pivot={activePivot}
            busy={busyPivot}
            onAccept={(p) => void handlePivotAction(p, "accepted")}
            onDismiss={(p) => void handlePivotAction(p, "dismissed")}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ApprovalStack
                approvals={approvals}
                agentsById={agentsById}
                busyId={busyApprovalId}
                onDecide={handleApprovalDecision}
              />
            </div>

            <div className="lg:col-span-4">
              <DoneWhileYouSlept tasks={tasks} agentsById={agentsById} />
            </div>
          </div>

          <CommandBar
            inputRef={commandInputRef}
            submitting={submittingCommand}
            onSubmit={handleCommandSubmit}
          />
        </div>
      )}
    </AppShell>
  );
}

export function DashboardOverview() {
  return (
    <ToastProvider>
      <DashboardOverviewInner />
    </ToastProvider>
  );
}
