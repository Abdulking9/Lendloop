# LendLoop

LendLoop is a neighborhood tool-lending board. Neighbors can browse available tools in public, then sign in to list items, request loans, and manage returns. Convex enforces authorization on the server. n8n handles request notifications, overdue reminders, and visible error handling.

Tagline: Borrow what you need. Lend what you don't.

## Architecture overview

```mermaid
flowchart LR
  Browser[Next.js App Router UI]
  Clerk[Clerk Auth]
  Convex[Convex queries mutations HTTP]
  N8N[n8n workflows]
  Notify[Slack Discord email or mock logger]

  Browser -->|Clerk session| Clerk
  Browser -->|authenticated queries and mutations| Convex
  Clerk -->|JWT| Convex
  Convex -->|HMAC signed webhook| N8N
  N8N -->|minimal notification payload| Notify
  N8N -->|HMAC signed callbacks| Convex
  N8N -->|daily signed GET overdue loans| Convex
```

The public page reads a Convex query that returns only tool name and category. Signed-in users work through dashboard views for listings, outgoing requests, incoming requests, and an admin panel. Loan status changes schedule a Convex action that posts a minimized, HMAC-signed payload to n8n. n8n verifies the signature and timestamp, sends a notification, and writes delivery status back to Convex. A daily n8n cron fetches overdue approved loans and writes reminder results with a deterministic idempotency key.

## Local setup

### 1. Install dependencies

```bash
npm install
cp .env.example .env.local
```

### 2. Configure Clerk

1. Create a Clerk application.
2. Copy the publishable key and secret key into `.env.local`.
3. Activate the Convex integration in the Clerk dashboard and copy the Frontend API URL.

### 3. Configure Convex

```bash
npx convex dev
```

This creates a deployment, writes `NEXT_PUBLIC_CONVEX_URL` and `CONVEX_DEPLOYMENT`, and regenerates `convex/_generated`.

Set Convex environment variables on the deployment:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
npx convex env set LENDLOOP_HMAC_SECRET "$(openssl rand -hex 32)"
npx convex env set N8N_WEBHOOK_URL "https://your-public-n8n-host/webhook/lendloop-loan-events"
npx convex env set ADMIN_BOOTSTRAP_CLERK_IDS "user_yourClerkUserId"
```

Use the same `LENDLOOP_HMAC_SECRET` in `.env.local` so Docker Compose can pass it to n8n. Convex HTTP actions are served from `https://<deployment>.convex.site`. Put that value in `CONVEX_SITE_URL`.

Admin bootstrap options:

- Add your Clerk user id to `ADMIN_BOOTSTRAP_CLERK_IDS`. The next profile sync promotes that user to `admin`.
- Or add a `role` claim of `admin` to the Clerk Convex JWT template.
- New users otherwise default to `user`.

### 4. Start the Next.js app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If keys are missing, the public page still renders and shows a setup banner instead of crashing.

### 5. Start n8n with Docker Compose

```bash
docker compose up -d
```

Open [http://localhost:5678](http://localhost:5678) and create the local owner account.

Import workflows in this order:

1. `n8n/workflows/error-handler.json`
2. `n8n/workflows/request-notification.json`
3. `n8n/workflows/overdue-reminders.json`

Then:

1. Open each notification workflow, confirm Settings > Error workflow points at **LendLoop Error Handler**. Re-select it if import assigned a new id.
2. Activate all three workflows.
3. Copy the production webhook URL for `lendloop-loan-events`. Convex cloud actions cannot reach `localhost`, so expose n8n with a tunnel such as Cloudflare Tunnel or ngrok and set `N8N_WEBHOOK_URL` on the Convex deployment to that public URL.

`NOTIFICATION_WEBHOOK_URL` is optional. Leave it empty to use the built-in mock logger, which writes a minimized notification line to the n8n execution log.

### 6. Test webhooks

Sign a request with the helper script:

```bash
export LENDLOOP_HMAC_SECRET=your-secret
node scripts/sign-request.mjs POST /webhook/lendloop-loan-events '{"eventType":"request_pending","loanId":"loan_demo","toolName":"Ladder","recipientDisplayName":"Sam","dateRange":"2026-04-01 to 2026-04-03","status":"pending","idempotencyKey":"notify:loan_demo:pending:1"}'
```

Send the body to the n8n production webhook with the printed `X-LendLoop-Timestamp` and `X-LendLoop-Signature` headers. A missing, stale, or tampered signature returns 401.

To fetch overdue loans from Convex:

```bash
node scripts/sign-request.mjs GET /api/automation/overdue-loans ""
curl -H "X-LendLoop-Timestamp: <timestamp>" \
  -H "X-LendLoop-Signature: <signature>" \
  "$CONVEX_SITE_URL/api/automation/overdue-loans"
```

### 7. Run checks

```bash
npm test
npm run lint
npm run build
```

## Environment variables reference

| Variable | Where it is used | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Next.js | Local app origin |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk frontend key |
| `CLERK_SECRET_KEY` | Next.js | Clerk server key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Next.js | Post sign-in redirect |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Next.js | Post sign-up redirect |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex client URL |
| `CONVEX_DEPLOYMENT` | Convex CLI | Selected Convex deployment |
| `CONVEX_SITE_URL` | n8n | Base URL for Convex HTTP actions |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Clerk issuer used by `convex/auth.config.ts` |
| `LENDLOOP_HMAC_SECRET` | Convex and n8n | Shared HMAC secret for automation traffic |
| `N8N_WEBHOOK_URL` | Convex and n8n | Public URL of the loan event webhook |
| `ADMIN_BOOTSTRAP_CLERK_IDS` | Convex | Comma-separated Clerk ids promoted to admin |
| `N8N_ENCRYPTION_KEY` | n8n | Encrypts stored n8n credentials |
| `N8N_HOST` / `N8N_PORT` / `N8N_PROTOCOL` | n8n | Local editor bind settings |
| `GENERIC_TIMEZONE` | n8n | Cron timezone |
| `N8N_BLOCK_ENV_ACCESS_IN_NODE` | n8n | Must be `false` so Code nodes can read `$env` |
| `NOTIFICATION_WEBHOOK_URL` | n8n | Optional Slack, Discord, or email webhook |
| `ERROR_WEBHOOK_URL` | n8n | Optional alert webhook for failed runs |

Secrets stay in environment variables or n8n credentials. Workflow JSON files contain `$env` references only.

## Security and data-minimization decisions

**Server-side RBAC.** UI checks only hide controls. Convex helpers in `convex/lib/auth.ts` enforce access: `requireUser`, `requireAdmin`, `assertToolOwner`, and `assertLoanParticipant`. Users can edit or delete only their own listings, approve or decline requests on their own tools, mark those loans returned, and cancel only their own pending requests. Admins can view every loan, remove any listing, and toggle Trusted Lender status.

**Public projection.** `tools.listPublicAvailable` maps each available listing through `toPublicToolProjection`, which returns `{ name, category }` only. Owner ids, names, emails, descriptions, and Clerk identifiers never leave the backend for unauthenticated callers.

**Bidirectional HMAC and replay protection.** Automation requests use HMAC-SHA256 over `timestamp.METHOD.path.body`. Both Convex and n8n send `X-LendLoop-Signature` and `X-LendLoop-Timestamp`. Verification uses a constant-time comparison and rejects timestamps outside a 5-minute window.

**Idempotency.** `automationEvents` is indexed by `idempotencyKey`. Notification write-backs and overdue reminders reuse the same key on retry. Reminder keys use `overdue:<loanId>:<YYYY-MM-DD>`, so a daily retry updates the existing audit row and returns 200 instead of creating a second reminder record.

**Secret hygiene.** `.env.example` documents every variable. Real values belong in `.env.local`, the Convex dashboard, and n8n environment or credentials. No workflow file or source file contains a live secret.

**Error visibility.** Both automation workflows point at the dedicated error workflow. Failed runs are logged, and an optional `ERROR_WEBHOOK_URL` can forward a short alert. Loan cards also show the latest automation status, including failures.

**Notification minimization.** n8n receives only `eventType`, `loanId`, `toolName`, `recipientDisplayName`, `dateRange`, `status`, and `idempotencyKey`. Borrower emails and Clerk identifiers stay in Convex.

## Production readiness note

This repository is ready for local evaluation. A production deployment still needs the following concrete changes:

- Host the Next.js app on a production platform and point Clerk at the production domain.
- Store `LENDLOOP_HMAC_SECRET`, Clerk secrets, and n8n encryption keys in AWS Secrets Manager or an equivalent manager, then inject them at runtime.
- Run n8n in queue mode with Postgres and Redis instead of the default local SQLite volume.
- Put n8n behind TLS and a private network path, and rotate the HMAC secret with a dual-read window.
- Add Sentry or Datadog for Next.js, Convex action failures, and n8n execution errors.
- Rate-limit public Convex queries and automation HTTP endpoints.
- Define audit retention for `automationEvents` and prune old n8n execution data.
- Switch Clerk to a production instance and keep the Convex user sync in place for profile and role updates.
- Add dead-letter alerting so repeated n8n or callback failures page an on-call owner.
- Restrict the admin bootstrap list and review Trusted Lender changes through an audit log.

## Project layout

- `app/` Next.js routes for the public board and authenticated dashboard
- `convex/` schema, RBAC helpers, HMAC helpers, loans, tools, and HTTP automation endpoints
- `n8n/workflows/` importable request notification, overdue reminder, and error handler workflows
- `tests/` Vitest coverage for HMAC, replay and tamper rejection, RBAC, date overlap, and idempotency keys
- `docker-compose.yml` local n8n service
