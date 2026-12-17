# ADR 0012: Paginate and search dashboard directory listings in the API

**Status:** Accepted

## Context

The dashboard previously retrieved entire patient, facility workforce, and member directories, then filtered only rows already held in the browser. This made large lists impractical and caused searches to omit records outside the loaded result.

## Decision

`GET /api/admin/directory/:kind` and `GET /api/admin/members` accept validated `page`, `pageSize`, and optional `search` parameters. They return `{ rows, page, pageSize, total, totalPages }`; search predicates run in PostgreSQL before the limited result set is returned. Doctors, nurses, and members remain authorized and scoped to the selected facility for root and administrator roles. The patient directory remains global and root-only, as established in ADR 0011.

## Consequences

The dashboard moves between pages and starts a new database search whenever the query changes. Existing clients that expected an unpaginated `data` array must consume the new paginated response. Verify dashboard changes with `pnpm --filter @medqueue/web build`; the API build remains subject to the documented TS5096 configuration limitation.

Member-removal controls and the corresponding API endpoint remain restricted to root and administrator roles; removal is limited to the selected facility assignment.

Facility-scoped doctor, nurse, and member tables omit internal ID columns while retaining IDs in API responses for stable rendering and authorized member operations.

Root and administrator users can bulk-select up to 100 facility-scoped doctors, nurses, or members. Bulk removal is authorized at the active facility and removes assignments rather than user accounts.

The fixed dashboard header reserves right-side control spacing so the native facility-select chevron does not touch its border and does not crowd the current-user icon.
