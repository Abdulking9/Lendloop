"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { AutomationActivity } from "@/components/automation-activity";

export default function IncomingRequestsPage() {
  const loans = useQuery(api.loans.listIncoming);
  const events = useQuery(
    api.automation.listForLoans,
    loans ? { loanIds: loans.map((loan) => loan._id) } : "skip",
  );
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);

  return (
    <section>
      <h2 className="mb-4 font-serif text-2xl">Incoming requests</h2>
      {loans === undefined ? (
        <p className="text-ink-soft">Loading incoming requests...</p>
      ) : loans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-paper-raised px-5 py-8 text-ink-soft">
          No one has requested your tools yet.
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
                      Borrower: {loan.borrowerName} · {loan.startDate} to{" "}
                      {loan.endDate}
                    </p>
                  </div>
                  <span className="rounded-full bg-paper px-3 py-1 text-sm capitalize">
                    {loan.status}
                  </span>
                </div>
                <div className="mt-3">
                  <AutomationActivity events={loanEvents} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {loan.status === "pending" ? (
                    <>
                      <button
                        className="rounded-full bg-forest px-3 py-1.5 text-sm text-white"
                        onClick={() => {
                          void approve({ loanId: loan._id });
                        }}
                      >
                        Approve
                      </button>
                      <button
                        className="rounded-full border border-line px-3 py-1.5 text-sm"
                        onClick={() => {
                          void decline({ loanId: loan._id });
                        }}
                      >
                        Decline
                      </button>
                    </>
                  ) : null}
                  {loan.status === "approved" ? (
                    <button
                      className="rounded-full border border-forest px-3 py-1.5 text-sm text-forest"
                      onClick={() => {
                        void markReturned({ loanId: loan._id });
                      }}
                    >
                      Mark returned
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
