# ADR 0128: Produce a portable API runtime bundle

## Status

Accepted

## Context

The API production build previously emitted JavaScript and runtime fixtures only
inside the monorepo. Deploying that output to another server still required a
matching workspace checkout, package-manager installation, and correct
production dependency resolution. That makes a small server release harder to
reproduce and can accidentally carry development dependencies into a runtime.

## Decision

The root `pnpm bundle:production` command rebuilds the shared utilities, API, and web
application, then recreates `production` as a release directory. Its API
runtime is isolated in `production/api`: the API `dist` output and non-secret
runtime profile, SQL migrations, a deployment-only `package.json`, Drizzle
configuration, a colocated PM2 ecosystem file, and the built local
`@medqueue/utils` package under `node_modules`, with a matching
`vendor/medqueue-utils` installation source. The web production build is copied
unchanged to `production/web` for deployment by its reviewed static host. The
generated API manifest declares every third-party API runtime dependency,
including PM2 and Drizzle Kit, and declares the local utility as
`file:./vendor/medqueue-utils` so npm retains or reinstalls it. Chalk remains
explicit because PM2's agent loads it at runtime. The utility build emits ESM,
matching the API runtime and preserving named utility imports during deployment.

The bundle intentionally excludes database migration tooling and secrets.
Operators apply migrations from a reviewed release environment before routing
traffic to the new service, and deliver `DATABASE_URL`, `JWT_SECRET`, email
credentials, and browser settings through the server's secret-management
mechanism. A host-provided Chrome or Chromium path remains necessary for PDF
reports when Puppeteer's downloaded browser is unavailable.

## Consequences

A Node.js 22+ API server can receive `production/api`, run `npm install
--omit=dev`, then run `npm run db:migrate` followed by `npm run pm2:start`,
without pnpm or the complete monorepo. The web host receives `production/web`
as its static deployment input. Every bundle build removes and recreates only
the generated `production` directory, preventing stale artifacts from a
previous release. Deployment procedures must retain secure runtime
configuration; the generated `.env` profile does not contain secrets.
