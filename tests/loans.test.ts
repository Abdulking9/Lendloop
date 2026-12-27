import { describe, expect, it } from "vitest";
import {
  assertValidDateRange,
  hasApprovedOverlap,
  isValidDateRange,
  rangesOverlap,
} from "../convex/lib/dates";
import {
  isDuplicateIdempotencyKey,
  notificationIdempotencyKey,
  overdueIdempotencyKey,
} from "../convex/lib/idempotency";
import { toPublicToolProjection } from "../convex/lib/projection";

describe("date range and overlap validation", () => {
  it("accepts ranges where endDate is on or after startDate", () => {
    expect(isValidDateRange("2026-04-01", "2026-04-01")).toBe(true);
    expect(isValidDateRange("2026-04-01", "2026-04-03")).toBe(true);
  });

  it("rejects inverted or malformed ranges", () => {
    expect(isValidDateRange("2026-04-03", "2026-04-01")).toBe(false);
    expect(isValidDateRange("04-01-2026", "2026-04-03")).toBe(false);
    expect(() => assertValidDateRange("2026-04-03", "2026-04-01")).toThrow(
      "endDate must be on or after startDate",
    );
  });

  it("detects overlapping approved loans", () => {
    expect(rangesOverlap("2026-04-01", "2026-04-05", "2026-04-05", "2026-04-08")).toBe(
      true,
    );
    expect(rangesOverlap("2026-04-01", "2026-04-03", "2026-04-04", "2026-04-06")).toBe(
      false,
    );

    expect(
      hasApprovedOverlap("2026-04-02", "2026-04-04", [
        { startDate: "2026-04-01", endDate: "2026-04-03", status: "approved" },
      ]),
    ).toBe(true);

    expect(
      hasApprovedOverlap("2026-04-02", "2026-04-04", [
        { startDate: "2026-04-01", endDate: "2026-04-03", status: "pending" },
      ]),
    ).toBe(false);
  });
});

describe("idempotency key generation", () => {
  it("builds deterministic notification and overdue keys", () => {
    expect(notificationIdempotencyKey("loan_1", "pending", 1710000000)).toBe(
      "notify:loan_1:pending:1710000000",
    );
    expect(overdueIdempotencyKey("loan_1", "2026-04-08")).toBe(
      "overdue:loan_1:2026-04-08",
    );
  });

  it("treats a repeated key as a duplicate", () => {
    const keys = ["overdue:loan_1:2026-04-08"];
    expect(isDuplicateIdempotencyKey(keys, "overdue:loan_1:2026-04-08")).toBe(
      true,
    );
    expect(isDuplicateIdempotencyKey(keys, "overdue:loan_1:2026-04-09")).toBe(
      false,
    );
  });
});

describe("public tool projection", () => {
  it("returns only name and category", () => {
    const projected = toPublicToolProjection({
      name: "Circular saw",
      category: "Power Tools",
      ownerId: "user_secret",
      ownerName: "Alex Neighbor",
      ownerEmail: "alex@example.com",
      description: "Corded saw",
      condition: "Good",
      clerkId: "clerk_123",
      tokenIdentifier: "https://clerk.example|clerk_123",
    });

    expect(projected).toEqual({
      name: "Circular saw",
      category: "Power Tools",
    });
    expect(projected).not.toHaveProperty("ownerId");
    expect(projected).not.toHaveProperty("ownerEmail");
    expect(JSON.stringify(projected)).not.toContain("alex@example.com");
  });
});
