# ADR 0078: Serve the portal Content Security Policy at the static-host boundary

## Status

Accepted

## Context

The browser portal is built separately from the Express API. Helmet protects API and Swagger responses but cannot set a Content Security Policy on the Vite application shell, its route fallbacks, or its offline fallback. The portal loads external Google Fonts, authenticated avatar and managed-file previews, a same-origin service worker, and one API origin configured through `VITE_API_URL`. A portal policy therefore needs a deliberate allowlist at the system that serves `apps/web/dist`.

## Decision

The production portal image serves the Vite output through Nginx and applies the reviewed policy in `apps/web/deploy/nginx/default.conf.template` to all portal responses, including deep-link and offline fallbacks. `CSP_API_ORIGIN` is required to be one exact HTTPS origin derived from `VITE_API_URL`; it does not accept paths, wildcards, or broad scheme sources. The policy permits same-origin scripts, workers, and frames only; it permits the HTTPS-only Cloudflare Web Analytics beacon at `https://static.cloudflareinsights.com`, Google Fonts, and `blob:`/`data:` only for images. The analytics exception is limited to script delivery; it does not broaden `connect-src`. It forbids objects, restricts base and form targets to the portal, and has no unsafe inline/eval allowance outside the isolated editor frame.

Deployments begin with `Content-Security-Policy-Report-Only` and use `CSP_REPORT_URI` for an approved HTTPS report endpoint. That endpoint retains only privacy-safe violation diagnostics: the directive, blocked origin/path, and deployment metadata. It must not retain authorization headers, payloads, or patient identifiers. After public, patient, operations, root, avatar, file, PDF, font, offline, and worker checks are clean, operations changes `CSP_HEADER_NAME` to `Content-Security-Policy`. Any new external origin requires a security review, a narrowly justified directive update, regression tests, and this ADR's update.

The portal permits same-origin frames only for the dedicated `/email-editor.html` document. Its route-specific policy permits inline styles and has `frame-ancestors 'self'`; it contains the email editor behind a sandboxed iframe and uses same-origin typed messages for content, template-variable insertion, and upload requests. The host captures an upload message's generated request identifier before the asynchronous upload, then includes that identifier in the success or failure response so concurrent editor uploads resolve correctly. The main portal policy remains free of unsafe inline/eval allowances. Vite emits matching local policies with the local API origin and HMR websocket allowed. They are report-only by default so development remains usable; setting `VITE_LOCAL_CSP_MODE=enforce` turns them into enforcement headers for route-level verification. Portal application components must use classes and stylesheet rules for layout and presentation; do not add React `style` props, style attributes, or runtime style mutations to solve positioning or sizing. Windows Nginx vhosts used for the public tunnel must reproduce this split: the portal response permits `frame-src 'self'` but keeps `frame-ancestors 'none'` and `X-Frame-Options: DENY`; only the exact editor document uses `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`, and the inline-style exception.

Swagger is separate from the portal. It is enabled locally by default and disabled in production unless `SWAGGER_ENABLED=true`; a production instance must be internal and independently protected. It must not broaden the portal CSP.

## Consequences

The web deployment has explicit configuration for its API origin and CSP rollout state. An invalid or overly broad origin stops the container before it serves traffic. Production deployers must supply the real API origin and review report-only violations before enforcement. The API retains Helmet for API responses, while Swagger no longer becomes unintentionally internet-accessible in production.
