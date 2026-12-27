import { describe, expect, it } from "vitest";
import {
  assertBorrowerAccess,
  assertLenderAccess,
  assertLoanParticipantAccess,
  assertToolOwnerAccess,
  AuthorizationError,
  requireAdminRole,
  requireAuthenticated,
  resolveRoleFromClaims,
} from "../convex/lib/rbac";

describe("RBAC and ownership guards", () => {
  it("requires an authenticated identity", () => {
    expect(() => requireAuthenticated(null)).toThrow(AuthorizationError);
    expect(requireAuthenticated({ id: "user_1" })).toEqual({ id: "user_1" });
  });

  it("allows only admins through the admin guard", () => {
    expect(() => requireAdminRole("user")).toThrow("Admin access required");
    expect(() => requireAdminRole("admin")).not.toThrow();
  });

  it("lets owners edit their listings and blocks other users", () => {
    expect(() =>
      assertToolOwnerAccess({
        ownerId: "user_a",
        actorId: "user_a",
        actorRole: "user",
      }),
    ).not.toThrow();

    expect(() =>
      assertToolOwnerAccess({
        ownerId: "user_a",
        actorId: "user_b",
        actorRole: "user",
      }),
    ).toThrow("You can only modify your own listings");
  });

  it("lets admins remove listings they do not own", () => {
    expect(() =>
      assertToolOwnerAccess({
        ownerId: "user_a",
        actorId: "admin_1",
        actorRole: "admin",
        allowAdmin: true,
      }),
    ).not.toThrow();
  });

  it("restricts loan actions to participants, lenders, or borrowers", () => {
    expect(() =>
      assertLoanParticipantAccess({
        borrowerId: "borrower",
        lenderId: "lender",
        actorId: "stranger",
        actorRole: "user",
      }),
    ).toThrow("You can only act on loans you participate in");

    expect(() =>
      assertLenderAccess({
        lenderId: "lender",
        actorId: "borrower",
        actorRole: "user",
      }),
    ).toThrow("Only the lender can manage this request");

    expect(() =>
      assertBorrowerAccess({
        borrowerId: "borrower",
        actorId: "lender",
      }),
    ).toThrow("Only the borrower can cancel this request");
  });

  it("defaults new users to the user role and honors bootstrap or JWT admin claims", () => {
    expect(
      resolveRoleFromClaims({
        clerkId: "user_123",
        bootstrapClerkIds: [],
      }),
    ).toBe("user");

    expect(
      resolveRoleFromClaims({
        clerkId: "user_admin",
        bootstrapClerkIds: ["user_admin"],
      }),
    ).toBe("admin");

    expect(
      resolveRoleFromClaims({
        clerkId: "user_123",
        jwtRole: "admin",
        bootstrapClerkIds: [],
      }),
    ).toBe("admin");
  });
});
