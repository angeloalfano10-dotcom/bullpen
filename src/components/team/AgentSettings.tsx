"use client";

import * as React from "react";
import { Play } from "lucide-react";
import { Button, Input, Textarea, Toggle } from "@/components/ui";
import type { Agent, Nightshift } from "@/types/polsia";

export function AgentSettings({
  agent,
  shifts,
  busyId,
  onSave,
  onToggleShift,
  onRunShift,
}: {
  agent: Agent;
  shifts: Nightshift[];
  busyId: string | null;
  onSave: (updates: { name: string; instructions: string; dailyCreditCap: number }) => Promise<void>;
  onToggleShift: (shift: Nightshift, enabled: boolean) => void;
  onRunShift: (shift: Nightshift) => void;
}) {
  const [name, setName] = React.useState(agent.name);
  const [instructions, setInstructions] = React.useState(agent.instructions ?? "");
  const [cap, setCap] = React.useState(agent.dailyCreditCap ?? 10);
  const [saving, setSaving] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        name: name.trim() || agent.name,
        instructions: instructions.trim(),
        dailyCreditCap: Math.max(0, Math.min(500, Math.round(cap) || 0)),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Textarea
          label="Standing instructions"
          hint="Used in every reply and task. Tone, prices, what to avoid."
          rows={5}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
        <Input
          label="Daily credit cap"
          type="number"
          min={0}
          max={500}
          value={cap}
          onChange={(e) => setCap(Number(e.target.value))}
        />
        <Button type="submit" variant="primary" size="sm" loading={saving}>
          Save changes
        </Button>
      </form>

      {shifts.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-slate-900">Routines</h3>
          <p className="mt-1 text-xs text-slate-500">
            Run these when you want them. Nothing runs on a timer yet.
          </p>
          <div className="mt-3 space-y-2">
            {shifts.map((shift) => (
              <div key={shift.id} className="flex items-center gap-3 rounded-xl border border-[#E6E4E0] p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{shift.name}</p>
                  <p className="text-xs text-slate-500">{shift.description}</p>
                </div>
                <Button
                  variant="outline"
                  size="xs"
                  leftIcon={<Play className="h-3 w-3" />}
                  disabled={!shift.enabled}
                  loading={busyId === shift.id}
                  onClick={() => onRunShift(shift)}
                >
                  Run now
                </Button>
                <Toggle size="sm" checked={shift.enabled} onChange={(v) => onToggleShift(shift, v)} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
