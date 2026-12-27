import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  assertBorrowerAccess,
  assertLenderAccess,
  assertLoanParticipantAccess,
  assertToolOwnerAccess,
  AuthorizationError,
  parseAdminBootstrapIds,
  requireAdminRole,
  requireAuthenticated,
  resolveRoleFromClaims,
  type Role,
} from "./rbac";

type AuthCtx = QueryCtx | MutationCtx;

export {
  AuthorizationError,
  parseAdminBootstrapIds,
  resolveRoleFromClaims,
  type Role,
};

function readJwtRole(identity: Record<string, unknown>): unknown {
  if (typeof identity.role === "string") {
    return identity.role;
  }
  if (identity.publicMetadata) {
    return identity.publicMetadata;
  }
  if (identity.public_metadata) {
    return identity.public_metadata;
  }
  if (identity.metadata) {
    return identity.metadata;
  }
  return undefined;
}

export async function getCurrentUser(
  ctx: AuthCtx,
): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }

  return await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
}

export async function requireUser(ctx: AuthCtx): Promise<Doc<"users">> {
  const identity = requireAuthenticated(await ctx.auth.getUserIdentity());
  const user = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();

  if (!user) {
    throw new AuthorizationError(
      "User profile is missing. Refresh after signing in.",
    );
  }

  return user;
}

export async function requireAdmin(ctx: AuthCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  requireAdminRole(user.role);
  return user;
}

export async function assertToolOwner(
  ctx: AuthCtx,
  toolId: Id<"tools">,
  options?: { allowAdmin?: boolean },
): Promise<{ user: Doc<"users">; tool: Doc<"tools"> }> {
  const user = await requireUser(ctx);
  const tool = await ctx.db.get(toolId);
  if (!tool) {
    throw new Error("Tool not found");
  }

  assertToolOwnerAccess({
    ownerId: tool.ownerId,
    actorId: user._id,
    actorRole: user.role,
    allowAdmin: options?.allowAdmin ?? false,
  });

  return { user, tool };
}

export async function assertLoanParticipant(
  ctx: AuthCtx,
  loanId: Id<"loans">,
  options?: { allowAdmin?: boolean },
): Promise<{ user: Doc<"users">; loan: Doc<"loans"> }> {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan) {
    throw new Error("Loan not found");
  }

  assertLoanParticipantAccess({
    borrowerId: loan.borrowerId,
    lenderId: loan.lenderId,
    actorId: user._id,
    actorRole: user.role,
    allowAdmin: options?.allowAdmin ?? false,
  });

  return { user, loan };
}

export async function assertLoanLender(
  ctx: AuthCtx,
  loanId: Id<"loans">,
): Promise<{ user: Doc<"users">; loan: Doc<"loans"> }> {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan) {
    throw new Error("Loan not found");
  }

  assertLenderAccess({
    lenderId: loan.lenderId,
    actorId: user._id,
    actorRole: user.role,
    allowAdmin: false,
  });

  return { user, loan };
}

export async function assertLoanBorrower(
  ctx: AuthCtx,
  loanId: Id<"loans">,
): Promise<{ user: Doc<"users">; loan: Doc<"loans"> }> {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan) {
    throw new Error("Loan not found");
  }

  assertBorrowerAccess({
    borrowerId: loan.borrowerId,
    actorId: user._id,
  });

  return { user, loan };
}

export function resolveSyncedRole(options: {
  clerkId: string;
  existingRole?: Role;
  identity: Record<string, unknown>;
}): Role {
  return resolveRoleFromClaims({
    clerkId: options.clerkId,
    existingRole: options.existingRole,
    jwtRole: readJwtRole(options.identity),
    bootstrapClerkIds: parseAdminBootstrapIds(
      process.env.ADMIN_BOOTSTRAP_CLERK_IDS,
    ),
  });
}
