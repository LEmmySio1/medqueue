# Architecture, evidence, and baseline boundaries

Reviewed on 2026-10-28. This is repository documentation, not a snapshot of live production configuration or patient data.

The expanded baseline also records ADR-derived intended contracts. Use the [full-filename decision crosswalk](adr-traceability.md) to distinguish current decisions, superseded clauses, and discrepancies. The source inventory covers the original 148 ADRs and the new consolidation-method ADR 0138; it is not evidence that all historical implementations or production operations were verified during this documentation task.

## Purpose and actors

MedQueue Flow coordinates healthcare discovery, appointments, operational queues, intake, consultations, records, files, and reports across care facilities.

| Actor          | Boundary                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------- |
| Public visitor | Public discovery, registration, contact, and explicit public assets                             |
| Patient        | Token-derived own profile, appointments, outcomes, and granted private files                    |
| Administrator  | Authorized active-facility operations and administrator tooling                                 |
| Doctor         | Assigned-facility clinical workflows plus attending-doctor/date/state checks                    |
| Nurse/staff    | Registered operational role policies and active-facility checks                                 |
| Root           | Database-wide administration/reporting with root-only API guards; no active-facility UI context |

Route middleware validates identity/roles; controllers/services must additionally constrain records, facility membership, and workflow state. Client-side route guards are navigation controls rather than an API security boundary. Generic CRUD registrations must be read together with `CrudController`, not inferred from their route guard alone.

## Runtime architecture

```mermaid
flowchart LR
    Web[React 19 / Vite portals] -->|HTTPS REST and authenticated stream| API[Express 5 API]
    API --> ORM[Drizzle and parameterized SQL]
    ORM --> PG[(PostgreSQL)]
    API --> Crypto[Clinical encryption and external keyring]
    Crypto --> Key[Restricted key files]
    Worker[Independent appointment expiry worker] --> ORM
    Worker --> Crypto
    API --> Files[Managed upload storage]
    API --> PDF[Puppeteer report renderer]
    API --> Mail[Configured transactional email provider]
    PG --> Outbox[Realtime outbox / NOTIFY]
    Outbox --> API
```

Node.js 22+ and pnpm manage the workspace. The browser uses React, React Router, Vite, and Tailwind/shared controls. The API uses TypeScript/Express, Drizzle plus raw SQL, PostgreSQL, JWT sessions, cookie parsing, image validation, templates, and Puppeteer. `@medqueue/utils` contains shared environment-appropriate helpers; Node-only helpers must stay out of browser code.

## Source and responsibility map

| Area                                               | Evidence                                                                                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Entry point, API namespace, CORS, liveness, errors | [index.ts](../../apps/api/src/index.ts), [ErrorHandler.ts](../../apps/api/src/app/middleware/ErrorHandler.ts)                                                                                    |
| Route registrations and role guards                | [ResourceRoutes.ts](../../apps/api/src/routes/ResourceRoutes.ts), [Authenticate.ts](../../apps/api/src/app/middleware/Authenticate.ts)                                                           |
| API request/response reference                     | [openapi.ts](../../apps/api/src/openapi.ts)                                                                                                                                                      |
| Portal workflows                                   | [PortalController.ts](../../apps/api/src/app/controllers/PortalController.ts), [RootPortalController.ts](../../apps/api/src/app/controllers/RootPortalController.ts)                             |
| Database shape and migrations                      | [schema.ts](../../apps/api/src/database/migrations/schema.ts), [migrations](../../apps/api/src/database/migrations)                                                                              |
| Browser routes, account/facility guards            | [routes.tsx](../../apps/web/src/routes/routes.tsx), [guards.tsx](../../apps/web/src/routes/guards.tsx)                                                                                           |
| Client API boundary                                | [api.ts](../../apps/web/src/api.ts)                                                                                                                                                              |
| Styling and shared presentation                    | [app.css](../../apps/web/src/app.css), [shared](../../apps/web/src/shared)                                                                                                                       |
| Key lifecycle and migration                        | [crypto guide](../../docs/crypto-documentation.md), [ADR 0136](../../docs/adr/0136-api-clinical-field-encryption.md), [ADR 0137](../../docs/adr/0137-production-clinical-encryption-backfill.md) |
| Deployment/operations                              | [compose.yaml](../../compose.yaml), [bundle-production.mjs](../../scripts/bundle-production.mjs), [API README](../../apps/api/README.md)                                                         |
| Decisions and regressions                          | [ADRs](../../docs/adr), [API tests](../../apps/api/tests), [web tests](../../apps/web/tests)                                                                                                     |

## Data and mutation model

Organizations own facilities. Users connect to person profiles and access roles; operational assignments connect clinicians/staff to facilities. Schedules expose care availability. Appointments connect patient, facility, appointed/attending doctor, status, and scheduling details. Outcomes and vital records connect to appointments; reports consume authorized projections of that data. Files, permission grants, templates, announcements/read markers, notifications, realtime events, and audit metadata have separate storage/lifecycle concerns.

Existing migrations install `updated_at` triggers, so database updates remain authoritative for audit timestamps even outside the ORM. Clinical narrative encryption uses existing text columns, not a new schema migration. The backfill is a distinct data operation with protected backups and maintenance prerequisites.

## Deployment and environment boundaries

The web/API origins, CORS, cookies, CSP, HTTPS proxy trust, browser executable, persistent uploads/settings, database connection, and key-file paths must match the actual deployment. Production bundles exclude private environment files and key material. Operators provision keys separately and keep them persistent across replacement bundles. Docker mounts the development/local host file as a runtime secret. Production can use the same file-based method without a cloud key service.

## Evidence limits and known differences

- Specifications cover major implemented contracts; they do not certify every route or demonstrate that every path is free from defects. The route inventory records middleware, not a row-level security audit.
- No production data conversion is asserted by this baseline. Deployment/backup verification remain operator tasks in the active change.
- Clinical encryption covers seven narrative columns only; identities, numeric vitals, files, and other data remain outside its scope. Legacy plaintext compatibility is still enabled.
- The expiry service currently selects all eligible dates before today, while the supplied contributor guide describes a yesterday-only boundary. The deployment-data spec records the current predicate; this discrepancy requires a separate explicit domain decision rather than silently changing worker behavior during documentation work.
- A previously observed CORS source assertion expects an unscoped middleware expression, while the API uses `/api`-scoped middleware. This documentation/backfill change does not alter CORS behavior to satisfy that stale assertion.
- Some UI/operations details evolve faster than the baseline. Update the relevant spec, source evidence, and README together when an implemented contract changes.

## Verification approach

Validate OpenSpec structure and local links; typecheck affected API code; run cryptographic and isolated synthetic-database backfill tests; check maintained-file formatting. Do not run production build checks under the current repository instructions. Keep unit/synthetic validation distinct from production migration execution and recovery rehearsal.
