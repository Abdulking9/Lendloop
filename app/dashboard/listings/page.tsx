"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  type ToolCategory,
  type ToolCondition,
} from "@/convex/lib/projection";
import type { Id } from "@/convex/_generated/dataModel";

const emptyForm = {
  name: "",
  category: "Hand Tools" as ToolCategory,
  condition: "Good" as ToolCondition,
  description: "",
};

export default function MyListingsPage() {
  const tools = useQuery(api.tools.listMine);
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<Id<"tools"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (editingId) {
        await updateTool({ toolId: editingId, ...form });
      } else {
        await createTool(form);
      }
      setForm(emptyForm);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <form
        onSubmit={onSubmit}
        className="h-fit rounded-2xl border border-line bg-paper-raised p-5"
      >
        <h2 className="font-serif text-2xl">
          {editingId ? "Edit listing" : "List a tool"}
        </h2>
        <div className="mt-4 grid gap-3">
          <label className="text-sm">
            Name
            <input
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm({
                  ...form,
                  category: event.target.value as ToolCategory,
                })
              }
              className="mt-1 w-full rounded-lg border border-line px-3 py-2"
            >
              {TOOL_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Condition
            <select
              value={form.condition}
              onChange={(event) =>
                setForm({
                  ...form,
                  condition: event.target.value as ToolCondition,
                })
              }
              className="mt-1 w-full rounded-lg border border-line px-3 py-2"
            >
              {TOOL_CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {condition}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Short description
            <textarea
              required
              rows={4}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              className="mt-1 w-full rounded-lg border border-line px-3 py-2"
            />
          </label>
        </div>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-forest px-4 py-2 text-sm text-white disabled:opacity-60"
          >
            {pending ? "Saving..." : editingId ? "Save changes" : "Create listing"}
          </button>
          {editingId ? (
            <button
              type="button"
              className="rounded-full px-4 py-2 text-sm"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
            >
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>

      <div>
        <h2 className="mb-4 font-serif text-2xl">My listings</h2>
        {tools === undefined ? (
          <p className="text-ink-soft">Loading your listings...</p>
        ) : tools.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-paper-raised px-5 py-8 text-ink-soft">
            You have not listed a tool yet.
          </p>
        ) : (
          <ul className="grid gap-3">
            {tools.map((tool) => (
              <li
                key={tool._id}
                className="rounded-2xl border border-line bg-paper-raised p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{tool.name}</h3>
                    <p className="text-sm text-ink-soft">
                      {tool.category} · {tool.condition} · {tool.availability}
                    </p>
                    <p className="mt-2 text-sm">{tool.description}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    className="rounded-full border border-line px-3 py-1.5 text-sm"
                    onClick={() => {
                      setEditingId(tool._id);
                      setForm({
                        name: tool.name,
                        category: tool.category,
                        condition: tool.condition,
                        description: tool.description,
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="rounded-full border border-danger/40 px-3 py-1.5 text-sm text-danger"
                    onClick={() => {
                      void removeTool({ toolId: tool._id }).catch((err) => {
                        setError(
                          err instanceof Error
                            ? err.message
                            : "Could not delete listing",
                        );
                      });
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
