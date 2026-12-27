#!/usr/bin/env node
/**
 * Sign a LendLoop automation request for local webhook testing.
 *
 * Usage:
 *   node scripts/sign-request.mjs POST /webhook/lendloop-loan-events '{"status":"pending"}'
 */

import { createHmac } from "node:crypto";

const [, , method = "GET", path = "/api/automation/overdue-loans", body = ""] =
  process.argv;
const secret = process.env.LENDLOOP_HMAC_SECRET;

if (!secret) {
  console.error("Set LENDLOOP_HMAC_SECRET before signing a request.");
  process.exit(1);
}

const timestamp = String(Math.floor(Date.now() / 1000));
const canonical = `${timestamp}.${method.toUpperCase()}.${path}.${body}`;
const signature = createHmac("sha256", secret).update(canonical).digest("hex");

console.log(`X-LendLoop-Timestamp: ${timestamp}`);
console.log(`X-LendLoop-Signature: ${signature}`);
console.log(`Canonical: ${canonical}`);
