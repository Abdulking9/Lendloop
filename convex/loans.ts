import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import {
  assertLoanBorrower,
  assertLoanLender,
  requireAdmin,
  requireUser,
} from "./lib/auth";
import { assertValidDateRange, hasApprovedOverlap } from "./lib/dates";
import { notificationIdempotencyKey } from "./lib/idempotency";

async function loadLoanCard(ctx: QueryCtx, loan: Doc<"loans">) {
  const tool = await ctx.db.get(loan.toolId);
  const borrower = await ctx.db.get(loan.borrowerId);
  const lender = await ctx.db.get(loan.lenderId);
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Removed listing",
    toolCategory: tool?.category ?? "Other",
    borrowerId: loan.borrowerId,
    lenderId: loan.lenderId,
    borrowerName: borrower?.displayName ?? "Neighbor",
    lenderName: lender?.displayName ?? "Neighbor",
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    createdAt: loan.createdAt,
    updatedAt: loan.updatedAt,
  };
}

async function scheduleNotification(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  status: string,
  revision: number,
) {
  await ctx.scheduler.runAfter(0, internal.automation.dispatchLoanEvent, {
    loanId,
    idempotencyKey: notificationIdempotencyKey(loanId, status, revision),
  });
}

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  returns: v.id("loans"),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    assertValidDateRange(args.startDate, args.endDate);

    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found");
    }
    if (tool.ownerId === user._id) {
      throw new Error("You cannot borrow your own tool");
    }

    const existingLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();

    if (
      hasApprovedOverlap(args.startDate, args.endDate, existingLoans)
    ) {
      throw new Error("Those dates overlap an approved loan");
    }

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: args.toolId,
      borrowerId: user._id,
      lenderId: tool.ownerId,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    await scheduleNotification(ctx, loanId, "pending", now);
    return loanId;
  },
});

export const cancelPending = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { loan } = await assertLoanBorrower(ctx, args.loanId);
    if (loan.status !== "pending") {
      throw new Error("Only pending requests can be cancelled");
    }
    const now = Date.now();
    await ctx.db.patch(loan._id, { status: "cancelled", updatedAt: now });
    await scheduleNotification(ctx, loan._id, "cancelled", now);
    return null;
  },
});

export const approve = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { loan } = await assertLoanLender(ctx, args.loanId);
    if (loan.status !== "pending") {
      throw new Error("Only pending requests can be approved");
    }

    const existingLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", loan.toolId))
      .collect();

    if (hasApprovedOverlap(loan.startDate, loan.endDate, existingLoans)) {
      throw new Error("Those dates overlap an approved loan");
    }

    const now = Date.now();
    await ctx.db.patch(loan._id, { status: "approved", updatedAt: now });
    await scheduleNotification(ctx, loan._id, "approved", now);
    return null;
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { loan } = await assertLoanLender(ctx, args.loanId);
    if (loan.status !== "pending") {
      throw new Error("Only pending requests can be declined");
    }
    const now = Date.now();
    await ctx.db.patch(loan._id, { status: "declined", updatedAt: now });
    await scheduleNotification(ctx, loan._id, "declined", now);
    return null;
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { loan } = await assertLoanLender(ctx, args.loanId);
    if (loan.status !== "approved") {
      throw new Error("Only approved loans can be marked returned");
    }
    const now = Date.now();
    await ctx.db.patch(loan._id, { status: "returned", updatedAt: now });
    await scheduleNotification(ctx, loan._id, "returned", now);
    return null;
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .collect();
    const cards = [];
    for (const loan of loans) {
      cards.push(await loadLoanCard(ctx, loan));
    }
    return cards.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .collect();
    const cards = [];
    for (const loan of loans) {
      cards.push(await loadLoanCard(ctx, loan));
    }
    return cards.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").collect();
    const cards = [];
    for (const loan of loans) {
      cards.push(await loadLoanCard(ctx, loan));
    }
    return cards.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});
