# Ofos v1 Ops Runbook

## Local setup

1. Install dependencies from repo root.

    pnpm install

2. Apply D1 migrations locally.

    cd apps/edge
    pnpm exec wrangler d1 migrations apply OFOS_DB --local

3. Start Worker and web app.

    pnpm dev:edge
    pnpm dev:web

4. Confirm health endpoint.

    curl http://127.0.0.1:8787/health

## Required Worker bindings

`apps/edge/wrangler.jsonc` must provide:

- `OFOS_DB` (D1)
- `IDEMPOTENCY_KV` (KV)
- `SCHEDULE_QUEUE` (Queue producer + consumer)
- `APP_NAME`, `AGENT_DOMAIN` (vars)

## Email routing

- Route `{name}@ofos.limit.codes` to the edge Worker email handler.
- Keep sender authorization enabled in `apps/edge/src/email/handler.ts`.
- Never invoke model/tool execution before `assertAuthorizedSender` succeeds.

## Scheduler

- Cron trigger wakes every 5 minutes (`*/5 * * * *`).
- Tick handler enqueues due jobs.
- Queue consumer processes each job and updates status.

## Recovery

- Failed scheduled jobs are marked `failed`; manually set status back to `pending` in D1 to retry.
- Duplicate inbound events are ignored using `provider_event_id` uniqueness.
- If outbound email fails, inspect Worker logs and resend from thread/message records.
