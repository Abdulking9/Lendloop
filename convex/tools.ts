import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { assertToolOwner, requireAdmin, requireUser } from "./lib/auth";
import { toPublicToolProjection } from "./lib/projection";

const categoryValidator = v.union(
  v.literal("Power Tools"),
  v.literal("Garden"),
  v.literal("Kitchen"),
  v.literal("Camping"),
  v.literal("Hand Tools"),
  v.literal("Automotive"),
  v.literal("Other"),
);

const conditionValidator = v.union(
  v.literal("New"),
  v.literal("Like New"),
  v.literal("Good"),
  v.literal("Fair"),
);

async function toolHasActiveLoan(
  ctx: QueryCtx,
  toolId: Id<"tools">,
): Promise<boolean> {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .first();
  return approved !== null;
}

async function decorateTool(ctx: QueryCtx, tool: Doc<"tools">) {
  const owner = await ctx.db.get(tool.ownerId);
  const onLoan = await toolHasActiveLoan(ctx, tool._id);
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
    ownerId: tool.ownerId,
    ownerDisplayName: owner?.displayName ?? "Neighbor",
    isTrustedLender: owner?.isTrustedLender ?? false,
    availability: onLoan ? ("On Loan" as const) : ("Available" as const),
    createdAt: tool.createdAt,
    updatedAt: tool.updatedAt,
  };
}

export const listPublicAvailable = query({
  args: {},
  returns: v.array(
    v.object({
      name: v.string(),
      category: v.string(),
    }),
  ),
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").collect();
    const available = [];

    for (const tool of tools) {
      const onLoan = await toolHasActiveLoan(ctx, tool._id);
      if (!onLoan) {
        available.push(toPublicToolProjection(tool));
      }
    }

    return available.sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const listAuthenticated = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const category = args.category;
    const tools = category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", category))
          .collect()
      : await ctx.db.query("tools").collect();

    const decorated = [];
    for (const tool of tools) {
      decorated.push(await decorateTool(ctx, tool));
    }
    return decorated.sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    const decorated = [];
    for (const tool of tools) {
      decorated.push(await decorateTool(ctx, tool));
    }
    return decorated.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const tools = await ctx.db.query("tools").collect();
    const decorated = [];
    for (const tool of tools) {
      decorated.push(await decorateTool(ctx, tool));
    }
    return decorated.sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  returns: v.id("tools"),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    const description = args.description.trim();

    if (name.length < 2 || name.length > 80) {
      throw new Error("Tool name must be between 2 and 80 characters");
    }
    if (description.length < 4 || description.length > 280) {
      throw new Error("Description must be between 4 and 280 characters");
    }

    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name,
      category: args.category,
      condition: args.condition,
      description,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await assertToolOwner(ctx, args.toolId);
    const name = args.name.trim();
    const description = args.description.trim();

    if (name.length < 2 || name.length > 80) {
      throw new Error("Tool name must be between 2 and 80 characters");
    }
    if (description.length < 4 || description.length > 280) {
      throw new Error("Description must be between 4 and 280 characters");
    }

    await ctx.db.patch(args.toolId, {
      name,
      category: args.category,
      condition: args.condition,
      description,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await assertToolOwner(ctx, args.toolId);
    const activeLoan = await ctx.db
      .query("loans")
      .withIndex("by_tool_and_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "approved"),
      )
      .first();
    if (activeLoan) {
      throw new Error("Return the active loan before deleting this listing");
    }

    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_and_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "pending"),
      )
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, {
        status: "cancelled",
        updatedAt: Date.now(),
      });
    }

    await ctx.db.delete(args.toolId);
    return null;
  },
});

export const adminRemove = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found");
    }

    const related = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();

    for (const loan of related) {
      if (loan.status === "pending" || loan.status === "approved") {
        await ctx.db.patch(loan._id, {
          status: "cancelled",
          updatedAt: Date.now(),
        });
      }
    }

    await ctx.db.delete(args.toolId);
    return null;
  },
});
