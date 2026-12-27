"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { TOOL_CATEGORIES } from "@/convex/lib/projection";
import type { Id } from "@/convex/_generated/dataModel";

export default function AllToolsPage() {
  const [category, setCategory] = useState<string>("");
  const tools = useQuery(
    api.tools.listAuthenticated,
    category
      ? { category: category as (typeof TOOL_CATEGORIES)[number] }
      : {},
  );
  const me = useQuery(api.users.current);
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const [activeToolId, setActiveToolId] = useState<Id<"tools"> | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const selectedTool = useMemo(
    () => tools?.find((tool) => tool._id === activeToolId) ?? null,
    [tools, activeToolId],
  );

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!activeToolId) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      await requestBorrow({ toolId: activeToolId, startDate, endDate });
      setActiveToolId(null);
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create request");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">All tools</h2>
        <label className="text-sm text-ink-soft">
          Category
          <select
            className="ml-2 rounded-lg border border-line bg-paper-raised px-3 py-2 text-ink"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {TOOL_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tools === undefined ? (
        <p className="text-ink-soft">Loading tools...</p>
      ) : tools.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-paper-raised px-5 py-8 text-ink-soft">
          No tools match this filter yet.
        </p>
      ) : (
        <ul className="grid gap-4">
          {tools.map((tool) => {
            const isOwner = me?._id === tool.ownerId;
            return (
              <li
                key={tool._id}
                className="rounded-2xl border border-line bg-paper-raised p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-xl">{tool.name}</h3>
                      {tool.isTrustedLender ? (
                        <span className="rounded-full bg-[#e5f2ea] px-2.5 py-1 text-xs font-medium text-ok">
                          Trusted Lender
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-ink-soft">
                      {tool.category} · {tool.condition} · {tool.ownerDisplayName}
                    </p>
                    <p className="mt-2 text-sm">{tool.description}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-sm ${
                      tool.availability === "Available"
                        ? "bg-[#e5f2ea] text-ok"
                        : "bg-[#f8e6d8] text-copper"
                    }`}
                  >
                    {tool.availability}
                  </span>
                </div>
                {!isOwner ? (
                  <button
                    className="mt-4 rounded-full border border-forest px-4 py-2 text-sm text-forest hover:bg-forest hover:text-white"
                    onClick={() => {
                      setActiveToolId(tool._id);
                      setError(null);
                    }}
                  >
                    Request to borrow
                  </button>
                ) : (
                  <p className="mt-4 text-sm text-ink-soft">This is your listing.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {selectedTool ? (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-ink/40 px-4">
          <form
            onSubmit={onSubmit}
            className="w-full max-w-md rounded-2xl bg-paper-raised p-6 shadow-lg"
          >
            <h3 className="font-serif text-2xl">Borrow {selectedTool.name}</h3>
            <p className="mt-1 text-sm text-ink-soft">
              Choose a start and end date. The end date must be on or after the
              start date.
            </p>
            <div className="mt-4 grid gap-3">
              <label className="text-sm">
                Start date
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2"
                />
              </label>
              <label className="text-sm">
                End date
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2"
                />
              </label>
            </div>
            {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-full px-4 py-2 text-sm"
                onClick={() => setActiveToolId(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-full bg-forest px-4 py-2 text-sm text-white disabled:opacity-60"
              >
                {pending ? "Sending..." : "Send request"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
