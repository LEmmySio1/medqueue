# ADR 0123: Supervise production API processes with PM2

## Status

Accepted

## Context

The production API server and appointment-expiry worker are independent long-running Node.js processes. Starting the worker through an ad hoc PM2 command while starting the API directly leaves process names, restart behavior, logs, reloads, and startup recovery inconsistent.

## Decision

The repository-root `ecosystem.config.cjs` is the canonical PM2 configuration. It starts exactly one `medqueue-api` process from `apps/api/dist/index.js` and one `medqueue-expiry-worker` process from the emitted appointment-expiry worker. Both use `apps/api` as their working directory and Node's production runtime environment file at `dist/.env`, so relative persistent-data paths retain the behavior defined by the production profile.

The root workspace ships PM2 as a production dependency and exposes `pm2:start`, `pm2:reload`, `pm2:stop`, `pm2:delete`, `pm2:status`, and `pm2:logs` scripts. Automatic restart uses a five-second delay and bounded early restart attempts. Operators must build before start or reload, use PM2's process-list save operation after successful deployment, and configure operating-system startup only with a reviewed service account and boot-time secret-delivery mechanism.

Secrets remain outside version control. PM2 may receive them from the host environment, and the ignored `apps/api/.env` remains an alternative local host store. The runtime profile and ecosystem configuration contain only non-secret defaults.

## Consequences

API and expiry-worker availability can be monitored, restarted, reloaded, and logged through a single named process-manager configuration. The worker continues to run as one instance, avoiding duplicate scheduling while retaining its existing idempotency safeguards. A production deployment now requires PM2 and a supported startup configuration in addition to Node.js, pnpm, reverse-proxy, and secret-management prerequisites.
