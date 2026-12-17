# ADR 0007: Swagger UI API Reference

## Status

Accepted

## Context

MedQueue Flow has a substantial role-protected HTTP surface. Maintaining a separate list of interactive documentation routes would drift from the API's central route registry, while an unstyled third-party documentation surface would not match the product's clinical visual language.

## Decision

Serve Swagger UI at `/api-docs` and its generated OpenAPI document at `/api-docs/openapi.json` on a dedicated server. `SWAGGER_PORT` selects that server's port and defaults to `3001`; the API continues to use `PORT`. Generate path and method entries from the registered API routes after route registration; this keeps the reference synchronized with the Express router. The OpenAPI server URL is derived from `HTTP_PROTOCOL`, `DOMAIN_NAME`, and `PORT`, so Try it out requests reach the API rather than the documentation server. Mark all non-public operations with the JWT bearer security scheme. The API overview uses Markdown to explain the public, patient, facility, doctor, and root scope model; bearer-token validation; request safety; and safe Try it out use. Begin every generated description with an explicit operation type (for example, authorized facility operation, root-only database-wide operation, or patient-owned workflow), then generate route-aware summaries, authorization context, inferred path parameters, known query parameters, request guidance, and intentional response descriptions. Use focused schemas for established workflow bodies while generic resource bodies intentionally avoid publishing patient data or credential examples.

Use Swagger UI's standard presentation so the API reference remains familiar to developers and follows the dependency's maintained UI behavior. The UI is a development and integration aid; users must supply only approved development data when executing requests.

## Consequences

New registered API paths automatically appear in the interactive reference, but handlers with specialized request or response contracts may need explicit OpenAPI enrichment in `src/openapi.ts`. The public documentation reveals endpoint structure and authorization requirements, not secrets or real patient data.

## Verification

Run `pnpm --filter @medqueue/api build`, then start the API and visit `http://localhost:3001/api-docs` (or the configured `SWAGGER_PORT`). Confirm that `/api-docs/openapi.json` contains registered `/api/*` routes, Try it out targets the configured API port, and bearer authorization can be entered without exposing it in the OpenAPI document.
