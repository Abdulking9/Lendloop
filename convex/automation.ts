import { v } from "convex/values";
import {
  internalAction,
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";
import {
  currentUnixTimestamp,
  signRequest,
  TIMESTAMP_HEADER,
  SIGNATURE_HEADER,
} from "./lib/hmac";

const WEBHOOK_PATH = "/webhook/lendloop-loan-events";

export const getLoanNotificationPayload = internalQuery({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      return null;
    }
    const tool = await ctx.db.get(loan.toolId);
    const borrower = await ctx.db.get(loan.borrowerId);
    const lender = await ctx.db.get(loan.lenderId);
    if (!tool || !borrower || !lender) {
      return null;
    }

    const recipientDisplayName =
      loan.status === "pending" ? lender.displayName : borrower.displayName;

    return {
      loanId: loan._id,
      eventType: `request_${loan.status === "cancelled" ? "cancelled" : loan.status}`,
      toolName: tool.name,
      recipientDisplayName,
      dateRange: `${loan.startDate} to ${loan.endDate}`,
      status: loan.status,
    };
  },
});

export const upsertAutomationEvent = internalMutation({
  args: {
    loanId: v.optional(v.id("loans")),
    eventType: v.string(),
    status: v.union(
      v.literal("queued"),
      v.literal("sent"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
    idempotencyKey: v.string(),
    message: v.string(),
  },
  returns: v.object({
    duplicate: v.boolean(),
    eventId: v.id("automationEvents"),
  }),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    const now = Date.now();
    if (existing) {
      if (existing.status === "sent" && args.status !== "sent") {
        return { duplicate: true, eventId: existing._id };
      }
      await ctx.db.patch(existing._id, {
        status: args.status,
        message: args.message,
        eventType: args.eventType,
        loanId: args.loanId ?? existing.loanId,
        updatedAt: now,
      });
      return { duplicate: true, eventId: existing._id };
    }

    const eventId = await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      eventType: args.eventType,
      status: args.status,
      idempotencyKey: args.idempotencyKey,
      message: args.message,
      createdAt: now,
      updatedAt: now,
    });
    return { duplicate: false, eventId };
  },
});

export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const payload = await ctx.runQuery(
      internal.automation.getLoanNotificationPayload,
      { loanId: args.loanId },
    );

    if (!payload) {
      await ctx.runMutation(internal.automation.upsertAutomationEvent, {
        loanId: args.loanId,
        eventType: "workflow_error",
        status: "failed",
        idempotencyKey: args.idempotencyKey,
        message: "Loan could not be loaded for notification",
      });
      return null;
    }

    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_HMAC_SECRET;

    if (!webhookUrl || !secret) {
      await ctx.runMutation(internal.automation.upsertAutomationEvent, {
        loanId: args.loanId,
        eventType: payload.eventType,
        status: "skipped",
        idempotencyKey: args.idempotencyKey,
        message: "n8n webhook or HMAC secret is not configured",
      });
      return null;
    }

    const body = JSON.stringify({
      eventType: payload.eventType,
      loanId: payload.loanId,
      toolName: payload.toolName,
      recipientDisplayName: payload.recipientDisplayName,
      dateRange: payload.dateRange,
      status: payload.status,
      idempotencyKey: args.idempotencyKey,
    });

    const timestamp = currentUnixTimestamp();
    const signature = await signRequest({
      secret,
      timestamp,
      method: "POST",
      path: WEBHOOK_PATH,
      body,
    });

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [TIMESTAMP_HEADER]: timestamp,
          [SIGNATURE_HEADER]: signature,
        },
        body,
      });

      if (!response.ok) {
        throw new Error(`n8n webhook returned ${response.status}`);
      }

      await ctx.runMutation(internal.automation.upsertAutomationEvent, {
        loanId: args.loanId,
        eventType: payload.eventType,
        status: "queued",
        idempotencyKey: args.idempotencyKey,
        message: "Notification workflow accepted the event",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to reach n8n";
      await ctx.runMutation(internal.automation.upsertAutomationEvent, {
        loanId: args.loanId,
        eventType: payload.eventType,
        status: "failed",
        idempotencyKey: args.idempotencyKey,
        message,
      });
    }

    return null;
  },
});

export const listForLoans = query({
  args: { loanIds: v.array(v.id("loans")) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const events = [];
    for (const loanId of args.loanIds) {
      const loan = await ctx.db.get(loanId);
      if (!loan) {
        continue;
      }
      const isParticipant =
        loan.borrowerId === user._id || loan.lenderId === user._id;
      if (!isParticipant && user.role !== "admin") {
        continue;
      }
      const loanEvents = await ctx.db
        .query("automationEvents")
        .withIndex("by_loanId", (q) => q.eq("loanId", loanId))
        .collect();
      events.push(
        ...loanEvents.map((event) => ({
          _id: event._id,
          loanId: event.loanId,
          eventType: event.eventType,
          status: event.status,
          message: event.message,
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
        })),
      );
    }
    return events.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const listOverdueLoans = internalQuery({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const overdue = [];
    for (const loan of approved) {
      if (loan.endDate >= args.today) {
        continue;
      }
      const tool = await ctx.db.get(loan.toolId);
      const borrower = await ctx.db.get(loan.borrowerId);
      if (!tool || !borrower) {
        continue;
      }
      overdue.push({
        loanId: loan._id as Id<"loans">,
        toolName: tool.name,
        recipientDisplayName: borrower.displayName,
        dateRange: `${loan.startDate} to ${loan.endDate}`,
        status: loan.status,
        endDate: loan.endDate,
      });
    }
    return overdue;
  },
});
