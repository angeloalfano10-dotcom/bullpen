"use client";

import * as React from "react";
import { Send, Sparkles } from "lucide-react";
import { Button, Input, Modal, Textarea, Toggle } from "@/components/ui";

export interface ComposeEmailPayload {
  customerName: string;
  customerEmail: string;
  subject: string;
  body: string;
  priority: "low" | "normal" | "high";
  autoReplyEnabled: boolean;
}

export interface ComposeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: ComposeEmailPayload) => Promise<void>;
  submitting: boolean;
}

const TEMPLATES = [
  {
    label: "Check-in",
    subject: "Quick check-in on your workspace",
    body: "Hi there,\n\nI noticed you got started recently and wanted to check in. Is there anything Bullpen can automate for you this week?\n\nBest,\nPolsia Team",
  },
  {
    label: "Follow-up",
    subject: "Following up on your request",
    body: "Hi there,\n\nJust circling back on our last note. Let us know if you'd like us to ship the proposed update — just reply yes and we'll handle the rest.\n\nBest,\nPolsia Team",
  },
  {
    label: "Announcement",
    subject: "New Nightshift automation is live",
    body: "Hi there,\n\nWe just shipped an upgrade to your overnight Nightshift loop with faster email triage and clearer diff summaries.\n\nReply anytime if you'd like us to adjust your schedule.\n\nBest,\nPolsia Team",
  },
];

export function ComposeModal({
  open,
  onClose,
  onSubmit,
  submitting,
}: ComposeModalProps) {
  const [customerName, setCustomerName] = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [priority, setPriority] = React.useState<"low" | "normal" | "high">("normal");
  const [autoReplyEnabled, setAutoReplyEnabled] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const reset = () => {
    setCustomerName("");
    setCustomerEmail("");
    setSubject("");
    setBody("");
    setPriority("normal");
    setAutoReplyEnabled(true);
    setError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const emailTrimmed = customerEmail.trim();
    if (!customerName.trim()) {
      setError("Enter the recipient's name.");
      return;
    }
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setError("Enter a valid recipient email address.");
      return;
    }
    if (!subject.trim()) {
      setError("Add a subject line.");
      return;
    }
    if (!body.trim()) {
      setError("Write a message before sending.");
      return;
    }

    try {
      await onSubmit({
        customerName: customerName.trim(),
        customerEmail: emailTrimmed,
        subject: subject.trim(),
        body: body.trim(),
        priority,
        autoReplyEnabled,
      });
      reset();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send email. Try again."
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Compose new email"
      description="Send an outbound message directly from your company inbox and optionally let Bullpen handle replies."
      size="lg"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="compose-email-form"
            variant="live"
            size="sm"
            loading={submitting}
            leftIcon={<Send className="h-3.5 w-3.5" />}
          >
            Send email
          </Button>
        </>
      }
    >
      <form id="compose-email-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500">
            <Sparkles className="h-3 w-3 text-[#F97316]" />
            Quick templates:
          </span>
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setSubject(tpl.subject);
                setBody(tpl.body);
                setError(null);
              }}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Recipient name"
            placeholder="Alex Rivera"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />
          <Input
            label="Recipient email"
            type="email"
            placeholder="alex@company.com"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            required
          />
        </div>

        <Input
          label="Subject"
          placeholder="Quick update on your account"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
        />

        <Textarea
          label="Message"
          rows={6}
          placeholder="Write your email..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
        />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Priority:
            </span>
            {(["low", "normal", "high"] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setPriority(level)}
                className={
                  priority === level
                    ? "rounded-md bg-zinc-950 px-2 py-0.5 text-[11px] font-medium capitalize text-white dark:bg-zinc-100 dark:text-zinc-950 cursor-pointer"
                    : "rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-zinc-600 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 cursor-pointer"
                }
              >
                {level}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Enable AI auto-reply
            </span>
            <Toggle
              checked={autoReplyEnabled}
              onChange={setAutoReplyEnabled}
              size="sm"
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400"
          >
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
