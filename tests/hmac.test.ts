import { describe, expect, it } from "vitest";
import {
  canonicalPayload,
  currentUnixTimestamp,
  isTimestampFresh,
  signRequest,
  timingSafeEqual,
  verifySignedRequest,
} from "../convex/lib/hmac";

const secret = "test-hmac-secret-value";

describe("HMAC signing and verification", () => {
  it("signs and verifies a matching request", async () => {
    const timestamp = currentUnixTimestamp();
    const body = JSON.stringify({ loanId: "loan_123", status: "pending" });
    const signature = await signRequest({
      secret,
      timestamp,
      method: "POST",
      path: "/api/automation/event-callback",
      body,
    });

    const result = await verifySignedRequest({
      secret,
      timestamp,
      signature,
      method: "POST",
      path: "/api/automation/event-callback",
      body,
    });

    expect(result).toEqual({ ok: true });
  });

  it("rejects a tampered body", async () => {
    const timestamp = currentUnixTimestamp();
    const signature = await signRequest({
      secret,
      timestamp,
      method: "POST",
      path: "/api/automation/event-callback",
      body: '{"status":"pending"}',
    });

    const result = await verifySignedRequest({
      secret,
      timestamp,
      signature,
      method: "POST",
      path: "/api/automation/event-callback",
      body: '{"status":"approved"}',
    });

    expect(result).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects a stale timestamp outside the replay window", async () => {
    const nowMs = Date.now();
    const staleTimestamp = String(Math.floor(nowMs / 1000) - 301);
    const body = "";
    const signature = await signRequest({
      secret,
      timestamp: staleTimestamp,
      method: "GET",
      path: "/api/automation/overdue-loans",
      body,
    });

    const result = await verifySignedRequest({
      secret,
      timestamp: staleTimestamp,
      signature,
      method: "GET",
      path: "/api/automation/overdue-loans",
      body,
      nowMs,
    });

    expect(result).toEqual({ ok: false, reason: "stale" });
    expect(isTimestampFresh(staleTimestamp, nowMs)).toBe(false);
  });

  it("rejects missing signature headers", async () => {
    const result = await verifySignedRequest({
      secret,
      timestamp: null,
      signature: null,
      method: "GET",
      path: "/api/automation/overdue-loans",
      body: "",
    });

    expect(result).toEqual({ ok: false, reason: "missing" });
  });

  it("builds a stable canonical payload", () => {
    expect(
      canonicalPayload("1710000000", "post", "/webhook/lendloop-loan-events", "{}"),
    ).toBe("1710000000.POST./webhook/lendloop-loan-events.{}");
  });

  it("compares signatures in constant time for equal-length values", () => {
    expect(timingSafeEqual("abcd", "abcd")).toBe(true);
    expect(timingSafeEqual("abcd", "abce")).toBe(false);
    expect(timingSafeEqual("abcd", "abc")).toBe(false);
  });
});
