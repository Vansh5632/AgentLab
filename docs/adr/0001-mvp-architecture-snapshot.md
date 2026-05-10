# ADR 0001: MVP Architecture Snapshot

- Status: accepted
- Date: 2026-05-09

## Context

We need to ship the AgentLab MVP loop end-to-end while keeping the architecture testable in
sandboxed environments without Docker, Postgres, or real provider keys.

## Decision

- Use TypeScript end-to-end with `pnpm` workspaces and Turborepo.
- Use Zod schemas defined in `packages/domain` as the single contract between every package.
- Persist data with Drizzle ORM on top of `better-sqlite3` instead of Prisma + Postgres for the
  MVP. The API works equally well against a Postgres URL once we swap the dialect.
- The runtime depends on capability registries (provider, tool, memory, eval) and emits events
  to a `TraceEventSink`. The API supplies a sink that both persists events to the database and
  publishes them on an in-process pub/sub for SSE.
- The web layer is a typed component library + hooks consumed by tests today and by a host page
  in the demo. We did not adopt Next.js because the MVP demo loop only needs typed components,
  React Testing Library, and a thin SSE hook.
- `simple_vector` memory and real provider adapters stay deferred (see TODO comments).

## Consequences

- Easier: every test runs in CI without external services. The same code works against Postgres
  by switching the database client.
- Harder: production deployment will need a Drizzle → Postgres migration job and a real Vite/
  Next.js host for the web bundle. Both are out of MVP scope but tracked in follow-up issues.
