# ADR 0120: Cloudflare Tunnel Public Ingress

## Status

Accepted

## Context

The local production-style portal is served by Nginx on port 80 with the `medqueue.local` virtual host. A public HTTPS endpoint is needed without opening inbound ports or replacing the existing local routing configuration.

## Decision

Cloudflare Tunnel `23a7e8f1-f776-4c1e-9f20-c15bf97a1345` is configured in `.cloudflared/config.yml`. It serves `medqueue.napps.fyi` from `http://127.0.0.1:80`, forwarding `medqueue.local` as the origin Host header so Nginx selects the existing portal virtual host. It serves `api-medqueue.napps.fyi` from the dedicated API Nginx listener at `http://127.0.0.1:8080`, forwarding `api.medqueue.local` so Nginx selects that virtual host. The first-level API hostname is intentionally used because it is covered by the zone's Universal SSL certificate. All unmatched tunnel requests return HTTP 404. The tunnel credential JSON stays in `.cloudflared/` and is excluded from Git.

## Consequences

Run `.cloudflared/run-tunnel.sh` from Bash after placing the downloaded credential file at the configured path. The runner fails safely when either the `cloudflared` binary or credentials are unavailable, locates the standard Windows `cloudflared.exe` installation when Bash does not expose it on `PATH`, converts its config path when invoked from WSL, then starts cloudflared with the committed configuration. The public deployment must rebuild the browser bundle and align API CORS, public URLs, cookie security, and CSP with `https://medqueue.napps.fyi` before use with protected health information. Express owns the API CORS policy and preflight responses; `D:/nginx/conf/vhosts/api.medqueue.local.conf` must proxy them without adding CORS headers. Set `CORS_ORIGIN` to the exact public HTTPS portal origin and keep `Access-Control-Allow-Credentials: true` enabled for the browser's cookie-backed refresh flow. After changing the edge configuration, validate and reload with `D:/nginx/nginx.exe -p D:/nginx -t` and `D:/nginx/nginx.exe -p D:/nginx -s reload`, then confirm an `OPTIONS /api/auth/refresh` request with the public portal `Origin` receives exactly one matching `Access-Control-Allow-Origin` header and `Access-Control-Allow-Credentials: true`.
