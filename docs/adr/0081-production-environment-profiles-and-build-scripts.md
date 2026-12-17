# ADR 0081: Keep local production profiles and build commands explicit

## Status

Accepted

## Context

The Cloudflare Tunnel deployment requires a web bundle that calls the public `api-medqueue.napps.fyi` host, while its local Nginx API listener and process retain a distinct production runtime profile. Shell-only environment overrides make releases hard to reproduce, while committing database credentials, JWT secrets, or email credentials would create an unacceptable security risk.

## Decision

The web workspace owns `apps/web/.env.prod`; both its ordinary `build` script and its `build:prod` alias invoke Vite in `prod` mode. This ensures common build invocations cannot silently select Vite's default `production` mode and fall back to the local API URL. Its Vite configuration explicitly uses the web workspace as its environment directory, so `vite build --mode prod` loads `apps/web/.env.prod` even when the configured build is launched from another working directory. The profile contains only public `VITE_*` values and sets the API base URL to `https://api-medqueue.napps.fyi/api`. The production Docker image invokes that same script and sets the identical public API URL as its overridable build argument, preventing a local development `.env` value from being embedded in a release bundle. Cloudflare Tunnel maps that host to the local Nginx API listener while preserving the expected local origin host header.

The API workspace owns `apps/api/.env.prod`, `build:prod`, and `prod:*` scripts for emitted production operations. `prod:start` and `prod:worker` load the profile with `--env-file` before starting the server or expiry worker; `prod:db:migrate` invokes Drizzle with that same profile; and `prod:db:seed` runs the baseline seeder from `dist`. The profile sets only non-secret runtime values: production mode, port, public HTTPS host names, the public portal CORS origin and URL, proxy trust, timezone, Swagger state, and persistent upload-policy and portal-visuals paths. The bundled profile uses `./dist/data/*.json`; the package scripts start from `apps/api`, making those paths portable across checkouts. Database and JWT secrets remain process-manager values or live in the ignored local API `.env` file. Naming every emitted-artifact operation `prod:*` keeps the production boundary visible and avoids accidentally invoking development commands.

The root `build:prod` command builds utilities, API, and web in dependency order. The API build copies the country and Philippine directory JSON fixtures into `dist/database/seeds/json`, and seed readers resolve them relative to their own emitted modules rather than the process working directory. Root start aliases preserve independent API-server and expiry-worker supervision. The API-only deployment bundle also exposes `npm run prod:db:seed`, which loads `dist/.env` and invokes the emitted baseline seeder after migrations; it intentionally does not include development or synthetic seed workflows.

The root `build:prod:watch` command first runs the dependency-ordered production build for utilities, API, and web, then delegates to the API workspace's existing `nodemon` development dependency. It watches API, web, and shared-utilities build inputs, together with root package/workspace configuration, and invokes the same root production build after a short debounce. Generated `dist` and utility bundle output are ignored to prevent recursive rebuilds.

## Consequences

Developers can reproduce the local production artifact with `pnpm build:prod` or `pnpm --filter @medqueue/web build`, or keep it current during local iteration with `pnpm build:prod:watch`, without remembering a shell-specific API URL. Production launch still requires secure provision of database, JWT, email, and browser-runtime values. The committed profiles are deployment configuration, not secret stores; any new secret must be added only to an ignored environment file or the process manager.
