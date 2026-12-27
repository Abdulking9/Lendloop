export type Role = "admin" | "user";

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function requireAuthenticated<T>(identity: T | null | undefined): T {
  if (identity === null || identity === undefined) {
    throw new AuthorizationError("Authentication required");
  }
  return identity;
}

export function requireAdminRole(role: Role): void {
  if (role !== "admin") {
    throw new AuthorizationError("Admin access required");
  }
}

export function assertToolOwnerAccess(options: {
  ownerId: string;
  actorId: string;
  actorRole: Role;
  allowAdmin?: boolean;
}): void {
  if (options.ownerId === options.actorId) {
    return;
  }
  if (options.allowAdmin && options.actorRole === "admin") {
    return;
  }
  throw new AuthorizationError("You can only modify your own listings");
}

export function assertLoanParticipantAccess(options: {
  borrowerId: string;
  lenderId: string;
  actorId: string;
  actorRole: Role;
  allowAdmin?: boolean;
}): void {
  if (
    options.actorId === options.borrowerId ||
    options.actorId === options.lenderId
  ) {
    return;
  }
  if (options.allowAdmin && options.actorRole === "admin") {
    return;
  }
  throw new AuthorizationError("You can only act on loans you participate in");
}

export function assertLenderAccess(options: {
  lenderId: string;
  actorId: string;
  actorRole: Role;
  allowAdmin?: boolean;
}): void {
  if (options.lenderId === options.actorId) {
    return;
  }
  if (options.allowAdmin && options.actorRole === "admin") {
    return;
  }
  throw new AuthorizationError("Only the lender can manage this request");
}

export function assertBorrowerAccess(options: {
  borrowerId: string;
  actorId: string;
}): void {
  if (options.borrowerId !== options.actorId) {
    throw new AuthorizationError("Only the borrower can cancel this request");
  }
}

export function parseAdminBootstrapIds(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

export function resolveRoleFromClaims(options: {
  clerkId: string;
  existingRole?: Role;
  jwtRole?: unknown;
  bootstrapClerkIds: string[];
}): Role {
  if (options.bootstrapClerkIds.includes(options.clerkId)) {
    return "admin";
  }

  if (options.jwtRole === "admin") {
    return "admin";
  }

  if (
    typeof options.jwtRole === "object" &&
    options.jwtRole !== null &&
    "role" in options.jwtRole &&
    (options.jwtRole as { role?: unknown }).role === "admin"
  ) {
    return "admin";
  }

  return options.existingRole ?? "user";
}
