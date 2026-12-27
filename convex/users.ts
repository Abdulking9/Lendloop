import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin, requireUser, resolveSyncedRole } from "./lib/auth";

export const store = mutation({
  args: {},
  returns: v.id("users"),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Authentication required");
    }

    const clerkId = identity.subject;
    const displayName =
      identity.name ?? identity.nickname ?? identity.email ?? "Neighbor";
    const email = identity.email ?? "";
    const now = Date.now();

    const existing = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    const role = resolveSyncedRole({
      clerkId,
      existingRole: existing?.role,
      identity: identity as unknown as Record<string, unknown>,
    });

    if (existing) {
      await ctx.db.patch(existing._id, {
        displayName,
        email,
        role,
        clerkId,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkId,
      role,
      isTrustedLender: false,
      displayName,
      email,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const current = query({
  args: {},
  returns: v.union(
    v.object({
      _id: v.id("users"),
      clerkId: v.string(),
      role: v.union(v.literal("admin"), v.literal("user")),
      isTrustedLender: v.boolean(),
      displayName: v.string(),
      email: v.string(),
    }),
    v.null(),
  ),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    if (!user) {
      return null;
    }

    return {
      _id: user._id,
      clerkId: user.clerkId,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
      displayName: user.displayName,
      email: user.email,
    };
  },
});

export const listForAdmin = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("users"),
      displayName: v.string(),
      email: v.string(),
      role: v.union(v.literal("admin"), v.literal("user")),
      isTrustedLender: v.boolean(),
      clerkId: v.string(),
    }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    return users
      .map((user) => ({
        _id: user._id,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        isTrustedLender: user.isTrustedLender,
        clerkId: user.clerkId,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrustedLender: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }
    await ctx.db.patch(args.userId, {
      isTrustedLender: args.isTrustedLender,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const meOrThrow = query({
  args: {},
  handler: async (ctx) => {
    return await requireUser(ctx);
  },
});
