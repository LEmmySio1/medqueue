# Release packaging and ingress

## Purpose

Record the reviewed ADR-derived contracts for release packaging and ingress. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0051-local-development-cors-origin.md](../../../docs/adr/0051-local-development-cors-origin.md)
- [0078-portal-content-security-policy.md](../../../docs/adr/0078-portal-content-security-policy.md)
- [0079-windows-nginx-local-production-host.md](../../../docs/adr/0079-windows-nginx-local-production-host.md)
- [0080-windows-nginx-api-host.md](../../../docs/adr/0080-windows-nginx-api-host.md)
- [0081-production-environment-profiles-and-build-scripts.md](../../../docs/adr/0081-production-environment-profiles-and-build-scripts.md)
- [0089-local-docker-compose-runtime.md](../../../docs/adr/0089-local-docker-compose-runtime.md)
- [0119-rotating-refresh-tokens-and-remembered-sessions.md](../../../docs/adr/0119-rotating-refresh-tokens-and-remembered-sessions.md)
- [0120-cloudflare-tunnel-public-ingress.md](../../../docs/adr/0120-cloudflare-tunnel-public-ingress.md)
- [0123-pm2-production-process-supervision.md](../../../docs/adr/0123-pm2-production-process-supervision.md)
- [0128-portable-api-runtime-bundle.md](../../../docs/adr/0128-portable-api-runtime-bundle.md)

## Requirements

### Requirement: Aligned origins and credentialed CORS

Vite SHALL use strict development ports and API/browser examples SHALL align. Express SHALL be the sole credentialed CORS owner using the approved explicit origin allowlist; proxies SHALL forward its response and preflight rather than duplicate CORS headers or use wildcard origins. Deployment request headers SHALL support authorized upload and realtime replay.

#### Scenario: Aligned origins and credentialed CORS

- **WHEN** a credentialed browser request passes through the API proxy
- **THEN** one approved origin policy is applied without duplicate allow-origin headers

### Requirement: Static host and content security

Reviewed static hosting SHALL provide SPA fallback, security headers, bounded origin-specific CSP, long-lived fingerprinted asset caching, and noncached shell/update entry points. CSP SHALL avoid broad unsafe sources and inline/eval exceptions outside the isolated editor boundary. CSP reports SHALL retain only approved privacy-safe diagnostics; changing report-only enforcement requires reviewed deployment verification.

#### Scenario: Static host and content security

- **WHEN** a production deep link or service-worker release is served
- **THEN** the shell uses the reviewed fallback/security policy without caching a stale entry document indefinitely

### Requirement: Production profiles and isolated runtime bundles

Production profiles SHALL align Vite prod-mode public configuration with API runtime environment loading. Standalone bundles SHALL contain the supported compiled runtime, runtime fixtures, migration commands/dependencies, utilities, PM2 config, and deployment examples while excluding secrets/private environment files. Bundle regeneration SHALL NOT be mistaken for an automatic deployment or recovery-key backup.

#### Scenario: Production profiles and isolated runtime bundles

- **WHEN** an operator prepares a portable API deployment
- **THEN** the reviewed bundle supplies runtime/migration tooling while host secrets and persistent keys are provisioned separately

### Requirement: Tunnel and process supervision

Reviewed ingress SHALL route portal/API hostnames to the proper local listeners, preserve required origin host headers, reject unmatched requests, and keep tunnel credentials out of Git. PM2 SHALL supervise independent API/expiry-worker processes with stable working directories, bounded restart policy, and reviewed service-account/boot-time secret delivery.

#### Scenario: Tunnel and process supervision

- **WHEN** an API process restarts under its production supervisor
- **THEN** its working directory and runtime profile remain stable without committing process secrets

### Requirement: Local Compose persistence and browser runtime

Local Compose SHALL coordinate database readiness/migrations, API, worker, and static web services; reuse the local API build definition and persist database/uploads/settings volumes. PostgreSQL host exposure SHALL remain loopback-only and development seed SHALL be opt-in. PDF rendering SHALL use the installed system Chromium rather than an unwanted second browser download.

#### Scenario: Local Compose persistence and browser runtime

- **WHEN** a local Compose container is replaced
- **THEN** persistent data/settings remain and ordinary startup does not implicitly reseed patient fixtures
