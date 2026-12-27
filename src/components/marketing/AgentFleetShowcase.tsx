"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

interface EmployeeProfile {
  id: string;
  name: string;
  role: string;
  dotColor: string;
  badgeBg: string;
  badgeText: string;
  summary: string;
  currentWork: string;
  recentWins: string[];
}

const EMPLOYEES: EmployeeProfile[] = [
  {
    id: "elena",
    name: "Elena",
    role: "Boss / Strategy",
    dotColor: "#6366F1",
    badgeBg: "bg-indigo-50",
    badgeText: "text-indigo-700",
    summary: "Runs your daily morning brief, sets priorities, and queues clear 4-line approvals.",
    currentWork: "Preparing your 2-line morning brief and lining up today's top 3 revenue actions.",
    recentWins: [
      "Queued 3 clear approval cards for your 2-minute morning review",
      "Tracked progress toward your $1,000 first-month milestone",
      "Daily morning briefing is always free ($0)",
    ],
  },
  {
    id: "marcus",
    name: "Marcus",
    role: "Local Research",
    dotColor: "#0EA5E9",
    badgeBg: "bg-sky-50",
    badgeText: "text-sky-700",
    summary: "Finds local demand gaps, scores ideas 0–100 with real proof, and builds prospect lists.",
    currentWork: "Checking local demand and verifying real buyers in your city.",
    recentWins: [
      "Scored 3 local business ideas with real neighborhood proof",
      "Found 10 real local prospects with verified contact details",
      "Mapped a concrete First-5-Customers playbook with clear pricing",
    ],
  },
  {
    id: "sam",
    name: "Sam",
    role: "Builder / Site",
    dotColor: "#8B5CF6",
    badgeBg: "bg-violet-50",
    badgeText: "text-violet-700",
    summary: "Builds and updates your live website, quote form, and instant payment link.",
    currentWork: "Publishing your live website and verifying your booking and checkout links.",
    recentWins: [
      "Published your live business website on a clean Bullpen web address",
      "Connected your lead form and instant payment link with 0% Bullpen cut",
      "Verified fast mobile loading so local visitors can book in 20 seconds",
    ],
  },
  {
    id: "maya",
    name: "Maya",
    role: "Marketing & Sales",
    dotColor: "#F59E0B",
    badgeBg: "bg-amber-50",
    badgeText: "text-amber-700",
    summary: "Writes friendly local outreach, runs small budget tests, and brings in warm buyers.",
    currentWork: "Drafting 10 warm, neighborly intro messages to your top local prospects.",
    recentWins: [
      "Drafted short, personal outreach notes ready for your 1-tap approval",
      "Prepared a small neighborhood ad test strictly within your daily cap",
      "Scheduled polite follow-ups for leads who opened your quote",
    ],
  },
  {
    id: "clara",
    name: "Clara",
    role: "Inbox & Follow-Up",
    dotColor: "#10B981",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700",
    summary: "Answers customer questions quickly, follows up on quotes, and books appointments.",
    currentWork: "Drafting warm, helpful replies to new customer inquiries in your inbox.",
    recentWins: [
      "Answered 6 pricing and availability questions in under 3 minutes",
      "Sent booking confirmations and reminders to this week's clients",
      "Requested reviews from happy customers after job completion",
    ],
  },
  {
    id: "john",
    name: "John",
    role: "Finance",
    dotColor: "#64748B",
    badgeBg: "bg-slate-100",
    badgeText: "text-slate-700",
    summary: "Tracks every dollar in and out, verifies auto-refunds, and writes your weekly money recap.",
    currentWork: "Auditing your credit ledger and verifying 100% auto-refunds on failed tasks.",
    recentWins: [
      "Confirmed 0% Bullpen revenue share on every customer payment",
      "Automatically refunded 100% of credits on a task that failed verification",
      "Weekly money recap is always free ($0)",
    ],
  },
];

export function AgentFleetShowcase() {
  const [selectedId, setSelectedId] = React.useState<string>("marcus");
  const selected = EMPLOYEES.find((e) => e.id === selectedId) ?? EMPLOYEES[0];

  return (
    <section
      id="team"
      className="border-b border-[#E6E4E0] bg-[#FAFAF9] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
              Six named AI employees, working together.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              No complex setup or prompts to memorize. Each employee owns a clear job and asks for
              your quick approval before sending messages or spending money.
            </p>
          </div>
          <Link
            href="/dashboard/team"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[#0F0F0E] transition-colors hover:text-slate-600"
          >
            Meet the team in workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* 6 Employee Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {EMPLOYEES.map((emp) => {
              const active = emp.id === selected.id;
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => setSelectedId(emp.id)}
                  className={`flex cursor-pointer flex-col rounded-2xl border p-5 text-left transition-all duration-150 ${
                    active
                      ? "border-[#0F0F0E] bg-white shadow-[0_4px_16px_rgba(15,23,42,0.07)] ring-1 ring-[#0F0F0E]/10"
                      : "border-[#E6E4E0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: emp.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="text-base font-semibold text-[#0F0F0E]">
                        {emp.name}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${emp.badgeBg} ${emp.badgeText}`}
                    >
                      {emp.role}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    {emp.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Employee Detail Card */}
          <div className="surface-card flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-3 border-b border-[#E6E4E0] pb-4">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: selected.dotColor }}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-base font-semibold text-[#0F0F0E]">
                      {selected.name}
                    </div>
                    <div className="text-xs text-slate-500">{selected.role}</div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Ready to work
                </span>
              </div>

              <div className="mt-5">
                <p className="text-xs font-medium text-slate-500">
                  What {selected.name} is working on
                </p>
                <p className="mt-1.5 text-base font-medium leading-snug text-[#0F0F0E]">
                  {selected.currentWork}
                </p>
              </div>

              <div className="mt-6 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-4">
                <p className="text-xs font-semibold text-[#0F0F0E]">
                  Recent everyday wins
                </p>
                <ul className="mt-3 space-y-2.5">
                  {selected.recentWins.map((win) => (
                    <li
                      key={win}
                      className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span>{win}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[#E6E4E0] pt-4 text-xs text-slate-500">
              <span>Chatting with {selected.name} is always $0</span>
              <Link
                href="/new"
                className="font-medium text-[#0F0F0E] hover:underline"
              >
                Put {selected.name} to work &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
