# ADR 0089: Provide a local Docker Compose runtime

**Status:** Accepted

## Context

Running MedQueue Flow locally required separately installed Node.js, pnpm, PostgreSQL, and a browser runtime for PDF reports. This made macOS onboarding error-prone and left the API, appointment-expiry worker, and web portal easy to start with mismatched environments. The application also needs persistent storage for PostgreSQL, protected uploads, and the root-managed upload policy.

## Decision

Provide a repository-root `compose.yaml` and two Dockerfiles. The Compose stack runs PostgreSQL, a one-shot migration service, the API, the appointment-expiry worker, and the Nginx-served web portal. Every Compose service that consumes the shared local API image also carries the same build definition, so a missing `medqueue-flow-api:local` is rebuilt rather than pulled from a registry. The API image builds the API and shared utilities with Node 22 and pnpm, installs Chromium, and supplies its explicit executable path for authorized PDF rendering. Its Puppeteer lifecycle hook honors `PUPPETEER_SKIP_DOWNLOAD=true`, so the image uses that system browser instead of attempting a second browser download during dependency installation. Named volumes retain PostgreSQL data, protected upload content, and the upload-policy JSON across container replacement.

Compose reads secrets only from the ignored `docker/.env`, created from the committed secret-free `docker/.env.example`. PostgreSQL is host-published only on the loopback interface at `localhost:5432`, allowing local database tools to connect without exposing it to the local network. API and worker startup requires the migration service to complete successfully. Demonstration data is an opt-in `seed` profile, run once manually after initial setup rather than on ordinary starts or restarts.

The local web build targets the host-published API at `http://localhost:3000/api`. Its report-only CSP is strictly limited to `http://localhost` origins and discards reports locally; the image keeps HTTPS-only origins and `upgrade-insecure-requests` as the default for deployed environments.

## Consequences

Docker Desktop is sufficient to bring up the full local stack on supported macOS hardware without installing Node, pnpm, PostgreSQL, or Chrome on the host. The development seed remains visibly separate from persistent data and cannot be accidentally invoked by `docker compose up`.

The Compose configuration is not a production deployment definition. Production operators must provide reviewed HTTPS origins, a privacy-safe CSP report endpoint, secure secret delivery, backups, and appropriate network boundaries. Removing named volumes intentionally destroys local database, upload, and upload-policy state.
