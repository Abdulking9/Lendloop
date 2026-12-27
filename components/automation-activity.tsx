"use client";

import { automationActivityLabel } from "@/lib/format";

type AutomationEvent = {
  _id: string;
  eventType: string;
  status: string;
  message: string;
  updatedAt: number;
};

export function AutomationActivity({
  events,
}: {
  events: AutomationEvent[] | undefined;
}) {
  if (!events || events.length === 0) {
    return (
      <p className="text-sm text-ink-soft">No automation activity recorded yet.</p>
    );
  }

  const latest = [...events].sort((a, b) => b.updatedAt - a.updatedAt)[0];

  return (
    <p
      className={`text-sm ${
        latest.status === "failed" ? "text-danger" : "text-ink-soft"
      }`}
    >
      {automationActivityLabel(latest)}
    </p>
  );
}
