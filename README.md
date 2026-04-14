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
pnpm build
```

## Next recommended step

Install your agent SDK, then hand the saved spec to the coding agent and implement from this structure instead of starting from scratch.
