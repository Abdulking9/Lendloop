"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { AutomationActivity } from "@/components/automation-activity";

export default function MyRequestsPage() {
  const loans = useQuery(api.loans.listMine);
  const events = useQuery(
    api.automation.listForLoans,
    loans ? { loanIds: loans.map((loan) => loan._id) } : "skip",
  );
  const cancelPending = useMutation(api.loans.cancelPending);

  return (
    <section>
      <h2 className="mb-4 font-serif text-2xl">My requests</h2>
      {loans === undefined ? (
        <p className="text-ink-soft">Loading your requests...</p>
      ) : loans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-paper-raised px-5 py-8 text-ink-soft">
          You have not requested a tool yet.
        </p>
      ) : (
        <ul className="grid gap-3">
          {loans.map((loan) => {
            const loanEvents = events?.filter((event) => event.loanId === loan._id);
            return (
              <li
                key={loan._id}
                className="rounded-2xl border border-line bg-paper-raised p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{loan.toolName}</h3>
                    <p className="text-sm text-ink-soft">
                      Lender: {loan.lenderName} · {loan.startDate} to {loan.endDate}
                    </p>
                  </div>
                  <span className="rounded-full bg-paper px-3 py-1 text-sm capitalize">
                    {loan.status}
                  </span>
                </div>
                <div className="mt-3">
                  <AutomationActivity events={loanEvents} />
                </div>
                {loan.status === "pending" ? (
                  <button
                    className="mt-3 rounded-full border border-line px-3 py-1.5 text-sm"
                    onClick={() => {
                      void cancelPending({ loanId: loan._id });
                    }}
                  >
                    Cancel request
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
