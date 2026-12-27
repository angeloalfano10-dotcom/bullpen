"use client";

import * as React from "react";
import { Globe, Copy, Check, ShieldCheck, Unlink, ArrowRight } from "lucide-react";
import { Modal, Button, Input, Badge } from "@/components/ui";

export interface CustomDomainModalProps {
  open: boolean;
  onClose: () => void;
  currentDomain?: string;
  defaultSubdomain: string;
  onSaveDomain: (domain: string | undefined) => Promise<void>;
}

const PROVIDERS = [
  { id: "godaddy", label: "GoDaddy" },
  { id: "namecheap", label: "Namecheap" },
  { id: "squarespace", label: "Squarespace" },
  { id: "cloudflare", label: "Cloudflare" },
  { id: "other", label: "Other registrar" },
] as const;

export function CustomDomainModal({
  open,
  onClose,
  currentDomain,
  defaultSubdomain,
  onSaveDomain,
}: CustomDomainModalProps) {
  const [domainInput, setDomainInput] = React.useState(currentDomain ?? "");
  const [provider, setProvider] = React.useState<string>("godaddy");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setDomainInput(currentDomain ?? "");
      setError(null);
    }
  }, [open, currentDomain]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable in restricted context.
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");

    if (!cleaned) {
      setError("Enter a web address like yourbusiness.com.");
      return;
    }

    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(cleaned)) {
      setError("Use a valid web address with no spaces (example: yourbusiness.com).");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSaveDomain(cleaned);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect custom link.");
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setSaving(true);
    try {
      await onSaveDomain(undefined);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remove custom link."
      );
    } finally {
      setSaving(false);
    }
  };

  const forwardingSteps = [
    {
      key: "root",
      label: "Main address",
      host: "Root (@)",
      destination: "76.76.21.21",
    },
    {
      key: "www",
      label: "www address",
      host: "www",
      destination: "sites.polsia.app",
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Custom Link Wizard"
      description="Use your own web address in 2 minutes. Your default link stays live while this connects."
      size="md"
      footer={
        <>
          {currentDomain && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Unlink className="h-3.5 w-3.5" />}
              onClick={handleDisconnect}
              disabled={saving}
              className="mr-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              Remove link
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            onClick={handleSubmit}
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
          >
            Connect Custom Link
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Current active link */}
        <div className="flex items-center justify-between rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#6F6C66]">
              Your live website link
            </p>
            <p className="truncate text-sm font-medium text-[#0F0F0E]">
              https://{defaultSubdomain}
            </p>
          </div>
          <Badge variant="success" dot>
            Secure &amp; Live
          </Badge>
        </div>

        {/* Step 1: Enter web address */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[#0F0F0E]">
            Step 1 — Enter the web address you own
          </p>
          <Input
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="yourbusiness.com"
            leftIcon={<Globe className="h-4 w-4 text-[#6F6C66]" />}
            error={error ?? undefined}
            hint="Works with both yourbusiness.com and book.yourbusiness.com."
          />
        </div>

        {/* Step 2: Where did you buy it? */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[#0F0F0E]">
            Step 2 — Where did you buy your web address?
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PROVIDERS.map((p) => {
              const active = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-[#0F0F0E] bg-[#0F0F0E] text-white"
                      : "border-[#E6E4E0] bg-white text-[#475569] hover:border-slate-300 hover:text-[#0F0F0E]"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: Paste these two simple settings */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[#0F0F0E]">
            Step 3 — Paste these two address settings in{" "}
            {PROVIDERS.find((p) => p.id === provider)?.label}
          </p>
          <div className="divide-y divide-[#E6E4E0] overflow-hidden rounded-xl border border-[#E6E4E0] bg-white">
            {forwardingSteps.map((step) => (
              <div
                key={step.key}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#0F0F0E]">
                    {step.label}{" "}
                    <span className="font-normal text-[#6F6C66]">
                      ({step.host})
                    </span>
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[#475569]">
                    Point to: {step.destination}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(step.key, step.destination)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6E4E0] bg-[#FAFAF9] px-2.5 py-1 text-[11px] font-medium text-[#0F0F0E] hover:bg-slate-100 cursor-pointer"
                >
                  {copiedKey === step.key ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 text-[#6F6C66]" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-xs text-emerald-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="leading-relaxed">
            Sam checks your link automatically and turns on padlock security for free. Your site never goes offline during the switch.
          </p>
        </div>
      </form>
    </Modal>
  );
}
