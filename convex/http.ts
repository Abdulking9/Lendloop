import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verifySignedRequest,
} from "./lib/hmac";
import { todayUtc } from "./lib/dates";
import { overdueIdempotencyKey } from "./lib/idempotency";

const http = httpRouter();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function requestPath(request: Request): string {
  return new URL(request.url).pathname;
}

async function verifyAutomationRequest(
  request: Request,
  body: string,
): Promise<Response | null> {
  const secret = process.env.LENDLOOP_HMAC_SECRET;
  if (!secret) {
    return jsonResponse({ error: "HMAC secret is not configured" }, 503);
  }

  const result = await verifySignedRequest({
    secret,
    timestamp: request.headers.get(TIMESTAMP_HEADER),
    signature: request.headers.get(SIGNATURE_HEADER),
    method: request.method,
    path: requestPath(request),
    body,
  });

  if (!result.ok) {
    const status = result.reason === "stale" ? 401 : 401;
    return jsonResponse({ error: "Invalid automation signature", reason: result.reason }, status);
  }

  return null;
}

http.route({
  path: "/api/automation/event-callback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    const unauthorized = await verifyAutomationRequest(request, body);
    if (unauthorized) {
      return unauthorized;
    }

    let payload: {
      loanId?: string;
      eventType?: string;
      status?: "queued" | "sent" | "failed" | "skipped";
      idempotencyKey?: string;
      message?: string;
    };

    try {
      payload = JSON.parse(body) as typeof payload;
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    if (!payload.idempotencyKey || !payload.eventType || !payload.status) {
      return jsonResponse({ error: "Missing callback fields" }, 400);
    }

    const result = await ctx.runMutation(
      internal.automation.upsertAutomationEvent,
      {
        loanId: payload.loanId as Id<"loans"> | undefined,
        eventType: payload.eventType,
        status: payload.status,
        idempotencyKey: payload.idempotencyKey,
        message: payload.message ?? "Automation callback received",
      },
    );

    return jsonResponse({ ok: true, duplicate: result.duplicate });
  }),
});

http.route({
  path: "/api/automation/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const unauthorized = await verifyAutomationRequest(request, "");
    if (unauthorized) {
      return unauthorized;
    }

    const today = todayUtc();
    const loans = await ctx.runQuery(internal.automation.listOverdueLoans, {
      today,
    });

    return jsonResponse({
      today,
      loans: loans.map((loan) => ({
        loanId: loan.loanId,
        toolName: loan.toolName,
        recipientDisplayName: loan.recipientDisplayName,
        dateRange: loan.dateRange,
        status: loan.status,
        idempotencyKey: overdueIdempotencyKey(loan.loanId, today),
      })),
    });
  }),
});

http.route({
  path: "/api/automation/reminder-callback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    const unauthorized = await verifyAutomationRequest(request, body);
    if (unauthorized) {
      return unauthorized;
    }

    let payload: {
      loanId?: string;
      status?: "queued" | "sent" | "failed" | "skipped";
      idempotencyKey?: string;
      message?: string;
    };

    try {
      payload = JSON.parse(body) as typeof payload;
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    if (!payload.idempotencyKey || !payload.status) {
      return jsonResponse({ error: "Missing callback fields" }, 400);
    }

    const today = todayUtc();
    if (
      payload.loanId &&
      payload.idempotencyKey !== overdueIdempotencyKey(payload.loanId, today) &&
      !payload.idempotencyKey.startsWith(`overdue:${payload.loanId}:`)
    ) {
      return jsonResponse({ error: "Unexpected reminder idempotency key" }, 400);
    }

    const result = await ctx.runMutation(
      internal.automation.upsertAutomationEvent,
      {
        loanId: payload.loanId as Id<"loans"> | undefined,
        eventType: "overdue_reminder",
        status: payload.status,
        idempotencyKey: payload.idempotencyKey,
        message: payload.message ?? "Overdue reminder processed",
      },
    );

    return jsonResponse({ ok: true, duplicate: result.duplicate });
  }),
});

http.route({
  path: "/api/health",
  method: "GET",
  handler: httpAction(async () => {
    return jsonResponse({ ok: true, service: "lendloop" });
  }),
});

export default http;
