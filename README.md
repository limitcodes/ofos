# Ofos

Cloudflare-first TypeScript monorepo for the Ofos email-agent product.

## Stack

- pnpm workspace
- React + Vite web app
- Cloudflare Worker backend
- D1-ready shared packages
- Oxlint + Oxfmt
- shadcn-style UI primitives

## Apps

- `apps/web` — frontend at `ofos.limit.codes`
- `apps/edge` — Worker for APIs, email handling, cron, and orchestration

## Packages

- `packages/shared` — shared types and utilities
- `packages/db` — DB types and schema placeholders
- `packages/agent-core` — orchestration placeholders
- `packages/tools` — tool contracts and placeholders

## Commands

```bash
pnpm install
pnpm dev:web
pnpm dev:edge
pnpm lint
pnpm format
pnpm typecheck
pnpm test
pnpm build
```

## Local Worker + Web flow

1. Apply D1 migration:
   - `cd apps/edge`
   - `pnpm exec wrangler d1 migrations apply OFOS_DB --local`
2. Start edge worker: `pnpm dev:edge`
3. Start web app: `pnpm dev:web`
4. Open the web app and complete signup -> verify -> login -> create agent.

Ops details are documented in `docs/v1-ops.md`.
