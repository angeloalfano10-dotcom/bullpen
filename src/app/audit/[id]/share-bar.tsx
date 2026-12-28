"use client";

import * as React from "react";
import { Check, Copy, Share2 } from "lucide-react";

export function AuditShareBar({ host, score, wrongCount, auditId }: { host: string; score: number; wrongCount: number; auditId: string }) {
  const [copied, setCopied] = React.useState(false);

  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/audit/${auditId}` : `https://bullpen.app/audit/${auditId}`;
  const shareText = `Just audited ${host} on Bullpen — scored ${score}/100 with ${wrongCount} concrete ${wrongCount === 1 ? "fix" : "fixes"} to tackle.`;
  const xIntent = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2.5">
      <a href={xIntent} target="_blank" rel="noreferrer" className="btn btn-quiet !py-3">
        <Share2 className="h-4 w-4" /> Share on X
      </a>
      <button type="button" className="btn btn-quiet !py-3" onClick={() => void copyLink()}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}
