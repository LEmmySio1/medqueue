# ADR 0164: Shared HTML allowlist sanitizer for announcements and templates

Status: Accepted (2026-12-05)

## Context

Announcement HTML was cleaned with regexes that could be bypassed (stored XSS), and email and report template HTML was saved as sent by the editor, then rendered in the email, the PDF renderer and the web editor.

## Decision

- `services/HtmlSanitizer.ts` rebuilds markup from an allowlist: only known tags and per-tag attributes are re-emitted, text is escaped, entities are decoded before link and scheme checks, and script, style, head, svg, form and similar elements are dropped with their content.
- Announcements (`safeHtml`) keep the previous tag and style allowlist. Images are allowed only from `/api/announcement-assets/<id>.<ext>` (no third-party origins); the web sanitizer uses the same rule.
- Templates (`safeTemplateHtml`) are cleaned on every save, preview and sample. They additionally allow layout tags (div, span, main, header, footer, section, headings, hr), a wider inline-style property allowlist with plain-token values (no `url()`, `expression`, `var()`), `role="presentation"` on tables, hrefs of the form `{{portal.*Url}}`, and images from `/api/template-assets/<id>` (relative or on this deployment's own origin). `{{variable}}` tokens pass through untouched and are validated by `validateTemplate` afterwards. The template save endpoints return the stored HTML.

## Consequences

Existing stored templates are not rewritten; they are cleaned the next time they are saved. The web editor's preview iframe still needs a restrictive CSP (security proposal in the run reports).

## Migration and rollout

No migration. **Before deploying, add `PUBLIC_API_URL` by hand to the server's existing `apps/api/.env`**: deploys keep the existing `.env` files and will not add new variables. The value is the API's public HTTPS origin only, with no path or trailing slash (for example `PUBLIC_API_URL=https://api-medqueue.napps.fyi`). Without it, absolute template-image URLs on the API origin are stripped on save. Then deploy the API, then web. Rollback: revert the API.
