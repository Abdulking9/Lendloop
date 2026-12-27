"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { AutomationActivity } from "@/components/automation-activity";

export default function AdminPage() {
  const me = useQuery(api.users.current);
  const loans = useQuery(
    api.loans.listAllForAdmin,
    me?.role === "admin" ? {} : "skip",
  );
  const tools = useQuery(
    api.tools.listAllForAdmin,
    me?.role === "admin" ? {} : "skip",
  );
  const users = useQuery(
    api.users.listForAdmin,
    me?.role === "admin" ? {} : "skip",
  );
  const events = useQuery(
    api.automation.listForLoans,
    me?.role === "admin" && loans
      ? { loanIds: loans.map((loan) => loan._id) }
      : "skip",
  );
  const adminRemove = useMutation(api.tools.adminRemove);
  const setTrustedLender = useMutation(api.users.setTrustedLender);

  if (me === undefined) {
    return <p className="text-ink-soft">Loading admin access...</p>;
  }

  if (me?.role !== "admin") {
    return (
      <p className="rounded-2xl border border-line bg-paper-raised px-5 py-8 text-ink-soft">
        Admin access is required for this panel. Convex enforces the same check
        on every admin query and mutation.
      </p>
    );
  }

  return (
    <section className="space-y-8">
      <div>
        <h2 className="mb-4 font-serif text-2xl">All loans</h2>
        {loans === undefined ? (
          <p className="text-ink-soft">Loading loans...</p>
        ) : loans.length === 0 ? (
          <p className="text-ink-soft">No loans have been created yet.</p>
        ) : (
          <ul className="grid gap-3">
            {loans.map((loan) => (
              <li
                key={loan._id}
                className="rounded-2xl border border-line bg-paper-raised p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{loan.toolName}</h3>
                    <p className="text-sm text-ink-soft">
                      {loan.borrowerName} borrowed from {loan.lenderName} ·{" "}
                      {loan.startDate} to {loan.endDate}
                    </p>
                  </div>
                  <span className="rounded-full bg-paper px-3 py-1 text-sm capitalize">
                    {loan.status}
                  </span>
                </div>
                <div className="mt-3">
                  <AutomationActivity
                    events={events?.filter((event) => event.loanId === loan._id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="mb-4 font-serif text-2xl">Listings</h2>
        {tools === undefined ? (
          <p className="text-ink-soft">Loading listings...</p>
        ) : (
          <ul className="grid gap-3">
            {tools.map((tool) => (
              <li
                key={tool._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper-raised p-4"
              >
                <div>
                  <p className="font-medium">{tool.name}</p>
                  <p className="text-sm text-ink-soft">
                    {tool.category} · {tool.ownerDisplayName}
                  </p>
                </div>
                <button
                  className="rounded-full border border-danger/40 px-3 py-1.5 text-sm text-danger"
                  onClick={() => {
                    void adminRemove({ toolId: tool._id });
                  }}
                >
                  Remove listing
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="mb-4 font-serif text-2xl">Trusted lenders</h2>
        {users === undefined ? (
          <p className="text-ink-soft">Loading lenders...</p>
        ) : (
          <ul className="grid gap-3">
            {users.map((user) => (
              <li
                key={user._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper-raised p-4"
              >
                <div>
                  <p className="font-medium">{user.displayName}</p>
                  <p className="text-sm text-ink-soft">
                    {user.email || "No email on file"} · {user.role}
                  </p>
                </div>
                <button
                  className="rounded-full border border-line px-3 py-1.5 text-sm"
                  onClick={() => {
                    void setTrustedLender({
                      userId: user._id,
                      isTrustedLender: !user.isTrustedLender,
                    });
                  }}
                >
                  {user.isTrustedLender
                    ? "Remove Trusted Lender"
                    : "Mark Trusted Lender"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
