"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export function PublicBoard() {
  const tools = useQuery(api.tools.listPublicAvailable);

  if (tools === undefined) {
    return <p className="text-ink-soft">Loading available tools...</p>;
  }

  if (tools.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-paper-raised px-5 py-8 text-ink-soft">
        No tools are listed as available yet. Sign in to add the first listing.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper-raised">
      {tools.map((tool, index) => (
        <li
          key={`${tool.name}-${tool.category}-${index}`}
          className="flex items-center justify-between px-5 py-4"
        >
          <span className="font-medium">{tool.name}</span>
          <span className="rounded-full bg-paper px-3 py-1 text-sm text-ink-soft">
            {tool.category}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PublicBoardFallback() {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-paper-raised px-5 py-8 text-ink-soft">
      Available tools will appear here after Convex is configured.
    </div>
  );
}
