# ADR 0079: Serve the local production portal through Windows Nginx

## Status

Accepted

## Context

The React/Vite portal must be exercised from the stable local hostname `medqueue.local` instead of the Vite development server. The portal's API is an Express process, not a PHP application, so the Nginx and PHP directories must not imply a FastCGI/PHP deployment path. Browser requests should remain same-origin to avoid exposing a separate API host and to keep the production bundle's API URL stable.

## Decision

Windows Nginx serves the generated `apps/web/dist` directory for `medqueue.local` on port 80 after the stock IIS Default Web Site is stopped. It applies SPA fallback with `try_files $uri $uri/ /index.html` and reverse-proxies `/api/` to the configured loopback Node API at `127.0.0.1:5000`, forwarding the standard host, client-address, and protocol headers. The static boundary applies a same-origin Content Security Policy plus frame, MIME-sniffing, and referrer protections. Static fingerprinted Vite assets receive a long-lived cache policy; `index.html`, the offline fallback, and the service worker are not cached.

The local Nginx host remains available at `http://api.medqueue.local:8081`, but the production web build uses `VITE_API_URL=https://api-medqueue.napps.fyi/api`. The portal Content Security Policy permits that exact public API origin. The API process uses the public portal's `CORS_ORIGIN` and `PUBLIC_APP_URL`, `TRUST_PROXY=true`, and keeps Swagger disabled. Local name resolution maps `medqueue.local` and `api.medqueue.local` to `127.0.0.1`. The API and appointment-expiry worker remain separately supervised Node processes.

## Consequences

The web app uses a controlled cross-origin API request path for API, authenticated avatar, and file requests. No PHP-FPM route is configured. Nginx cannot make the application functional without the separately running API, database, and expiry worker. This hostname is an HTTP-only local production-style environment; any public deployment must use HTTPS and retain the stricter CSP deployment requirements from ADR 0078.
