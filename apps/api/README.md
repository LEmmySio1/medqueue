# MedQueue Flow API

## Purpose, portal roles, and scope

`@medqueue/api` is the Express/PostgreSQL service for MedQueue Flow. It authenticates users and is the final authority for access control and data validation. It serves privacy-safe public discovery and registration flows, patient self-service data, facility-scoped operations for administrators, doctors, nurses, and staff, and root-only database-wide oversight under `/api/root/*`. Root-only directory retirement soft-deletes the linked account, marks it inactive, and disables relevant facility assignments while retaining historical records.

Patient routes derive ownership from the token subject. Operational routes require an active authorized facility assignment. Root routes never accept or infer active-facility context. Client-side route guards improve navigation only; every access decision is enforced again here.

| Role      | Database description                                                                                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `root`    | Provides database-wide oversight and root-only administration across the MedQueue Flow network; it does not use facility context.                    |
| `admin`   | Manages members, appointments, schedules, and operational reporting for assigned facilities; access is limited to active facility assignments.       |
| `doctor`  | Provides clinical care at assigned facilities, managing their appointment queue, consultations, and authorized patient history and outcomes.         |
| `nurse`   | Supports authorized facility operations by viewing appointment and patient workflow information within active facility assignments.                  |
| `staff`   | Coordinates day-to-day operations at assigned facilities, including appointment and schedule workflows, without administrator or clinical authority. |
| `patient` | Uses self-service access to maintain a personal profile and manage only their own appointments and related health information.                       |

## Architecture

Express 5 receives validated HTTP requests, middleware authenticates short-lived HS256 JWTs, controllers and services apply role/facility rules, and Drizzle executes parameterized PostgreSQL queries. Private avatar renditions remain outside public static serving and are returned only from the authenticated media route. The source layout is documented in [Structure](#structure).

PostgreSQL maintains `updated_at` values for every timestamped application table through a shared `BEFORE INSERT OR UPDATE` trigger. This makes inserts and updates from controllers, workers, seeds, and direct parameterized SQL consistently record the database write time. When a new migration adds an `updated_at` column, it must attach the same trigger; see [ADR 0135](../../docs/adr/0135-database-managed-updated-at-timestamps.md).

The API server accepts only requests under `/api`; every other path, including the root (`/`), ends with an empty 404 response before parsing cookies or request bodies. `GET /api/health` is the sole unauthenticated liveness endpoint: it returns only `{ "status": "ok" }`, sends `Cache-Control: no-store`, does not query persistence, and is used by the web portal’s availability notice. See [ADR 0012](docs/adr/0012-api-welcome-page.md). Docker Compose uses the same liveness endpoint. Malformed JSON returns 400 and oversized request bodies return 413. Database failures during session verification return a generic server error. Swagger UI authorization lasts only until the page reloads.

## Realtime notifications

`notifications` is a recipient-scoped inbox table; `realtime_events` is a 24-hour invalidation-only transactional outbox. Apply database migrations before enabling the web realtime provider so these tables exist before `/api/notifications` or `/api/realtime/stream` receive traffic. `GET /api/notifications`, `POST /api/notifications/:id/read`, and `POST /api/notifications/read-all` use the token subject exclusively. `GET /api/realtime/stream` is authenticated SSE, with a 20-second heartbeat and bounded `Last-Event-ID` replay. Set `REALTIME_ENABLED=false` to disable the listener during a controlled rollout. PostgreSQL must support `LISTEN`/`NOTIFY`; proxies must not buffer the stream or kill healthy heartbeat traffic. Never include clinical content, filenames, tokens, or free text in event payloads or logs.

File-download grants and revocations are durable authorization operations. Their recipient inbox/realtime write is secondary: a delivery failure cannot return a 500 after the access mutation has completed, and a repeated grant for an existing recipient is successful. Root grants are database-wide and do not require a facility ID; facility-scoped grants require an authorized active facility and an eligible recipient.

## Realtime notifications

`notifications` is a recipient-scoped inbox table; `realtime_events` is a 24-hour invalidation-only transactional outbox. `GET /api/notifications`, `POST /api/notifications/:id/read`, and `POST /api/notifications/read-all` use the token subject exclusively. `GET /api/realtime/stream` is authenticated SSE, with a 20-second heartbeat and bounded `Last-Event-ID` replay. Set `REALTIME_ENABLED=false` to disable the listener during a controlled rollout. PostgreSQL must support `LISTEN`/`NOTIFY`; proxies must not buffer the stream or kill healthy heartbeat traffic. Never include clinical content, filenames, tokens, or free text in event payloads or logs.

## Root portal API

## Announcements

`announcement_reads` stores one notice or emergency acknowledgement per signed-in user, keyed by announcement and user with cascading cleanup when either record is removed. `POST /api/announcements/:id/read` rechecks the caller's root or active-facility scope before recording it, and `GET /api/announcements/alerts` omits acknowledgements for that caller. This keeps an alert hidden only for the user who marked it read.

`GET /api/notifications` defaults to the authenticated recipient's latest 30 unread items and unread count. `?view=all` returns read and unread items in pages of 30, newest first. Use the returned `nextBeforeId` as `beforeId` to load older records. The cursor and results are scoped to the same recipient, and responses are private and non-cacheable. Individual and bulk read actions persist `read_at` so items move out of Unread while remaining visible in All notifications.

`announcement_types` defines the fixed News, Notice, Emergency, Advisory, and Event categories and their presentation metadata. `announcements` references both its creator and optional target facility, enabling network-wide posts without weakening facility scoping. Published lists and detail reads show announcements whose publish date has arrived, newest first. Managers can request `scheduled=true` on the existing list endpoints to see future posts. Facility admins see scheduled posts for their managed facility, and root can view scheduled posts across the network or filter by facility. `GET /api/admin/announcements` allows authorized operational roles to view their active facility's and network-wide posts, while `GET /api/admin/announcements/:id` returns one announcement only when the supplied active facility scope is authorized; its `POST|PUT|DELETE` operations are administrator-only and require an active assignment. `GET|POST|PUT|DELETE /api/root/announcements` is root-only, and `GET /api/root/announcements/:id` returns one root-authorized record or, when an active facility is supplied by the administrator portal, that facility's or network-wide record; root may target a facility or the whole network. The API rejects editing or deleting any announcement at or after its publish date. `GET /api/announcements/alerts` returns only currently due notices and emergencies published within the prior three days for the authorized scope. Server-side validation limits announcement HTML to presentation markup and removes active content; HTTPS-only images are canonicalized to safe `src`, `alt`, and lazy-loading attributes before persistence, and the browser applies a second defensive sanitization before rendering. Do not place patient data, credentials, or operationally sensitive details in announcements.

Development seeding runs after the sample directory is available and is idempotent. It creates 10 root-authored News, Advisory, and Event posts each, plus one root Notice and Emergency. Every active demo facility receives one Notice and Emergency and an independently randomized 1–20 posts for each of News, Advisory, and Event. Facility posts use an assigned administrator as creator when available, with the root development user as a safe fallback. The seeder never runs in production and uses only generic, non-clinical copy. `db:seed:heavy-load` is a separate, disposable development fixture for directory and query load checks; it creates 20–30 organizations and 1,000–1,599 facilities round-robin across them, along with thousands of users, 100,000–199,999 appointments, and 50–100 text-only Lorem Ipsum announcements. Organization, facility, and person localities use valid province, municipality, and barangay rows from the Philippine reference directory; exactly 25% of appointments are confirmed future visits. `db:seed:production` is a separate baseline runner for only root/reference/template definitions and the root administrator.

`GET /api/root/overview`, `/api/root/appointments`, `/api/root/schedules`, and `/api/root/:kind` serve the root portal. These GET endpoints require the `root` role and query across the network. `POST /api/root/specializations` is also root-only; it accepts a 2–120-character name and an optional description up to 1,000 characters, normalizes whitespace, and rejects case-insensitive duplicate names. The generic `POST /api/resources/specializations` route is root-only as well. The overview includes a seven-calendar-month series for the five facilities with the most non-deleted appointments in that window, including zero-count months for each selected facility; monthly counts are calculated before the response is aggregated so the endpoint remains valid in PostgreSQL. Appointments optionally filter by facility without adopting active-facility context. Directory responses are paginated with 20, 50, or 100 rows. `GET /api/root/patients/:id/consultations` returns one patient's appointment metadata plus facility and attended-doctor filter options; it accepts optional `facilityId`, `doctorId`, and `status` filters. Diagnoses and prescriptions are excluded until the root user explicitly requests `GET /api/root/patients/:id/consultations/sensitive` with the same optional
filters.

`GET /api/root/system-status` is also root-only. It returns database size, active-role counts (including root accounts) from the existing ten-minute heartbeat window, the API process’s resident memory, and the combined API/web deployment footprint. Set `MONITORING_WEB_ROOT` to the deployed web directory when it is not adjacent to the API working directory. The endpoint does not report host-wide RAM or filesystem capacity, and static web assets do not have server-side RAM usage. Capacity data is informational and intentionally excludes paths, user identities, patient data, credentials, and raw host errors. `GET /api/root/event-logs` accepts optional facility, date-range, and cursor filters; omitted or blank dates do not become database date casts.

`GET /api/root/system-status/deployment` returns the running release version, short commit IDs, and checker state to root accounts. The API reads `dist/release.json` for the running build and `~/.local/state/medqueue-branch-check/status.json` for the rollout. It looks up the target version in the target commit's root `package.json` once Git has that commit locally. Set `MONITORING_DEPLOYMENT_STATUS_FILE` or `MONITORING_DEPLOYMENT_REPO` when the checker uses another snapshot or checkout path. A missing or stale checker reports `unavailable` while the running version stays visible.

## Role dashboard and staff appointment contracts

`GET /api/dashboard/overview?facilityId=…` is restricted to doctor, nurse, and staff assignments at the selected facility. A doctor response includes their confirmed visits today, their ongoing consultations (including coverage and visits started on an earlier date), their schedules, and uncapped pending decision totals at the selected facility. `POST /api/admin/appointments` is restricted to root, administrator, and staff roles; it creates a pending appointment only after validating active facility access, the patient’s prior facility relationship, the doctor-facility assignment and matching schedule, and duplicate active patient time slots. Privileged availability lookups also check facility assignment.

Register the concrete `/dashboard/overview` route before the legacy `/dashboard/:role` identity route. Otherwise `overview` matches the role parameter and incorrectly returns 403 before the facility-scoped handler runs. A legitimate 403 from the overview handler still means the authenticated user lacks an active assignment to the requested facility.

## Facility PDF reports

`GET /api/admin/reports/:kind?facilityId=…` is a facility-scoped operational export for root, administrator, doctor, nurse, and staff users with an active authorized facility assignment. Doctors may download `appointments`, `patients`, `medical-record`, and `medical-certificate`; nurses and staff may download `appointments`, `medical-record`, and `medical-certificate`; root and administrators may download the full library. The patient register includes only patient-role accounts with non-deleted appointments at the authorized facility. Medical reports require `patientId`. Each report kind renders the facility's stored Template Manager template for its slug to a private PDF in memory. `GET /api/root/reports/:kind` is a separate root-only, database-wide export for patients, appointments, metrics, the care directory, facilities, schedules, and selected-patient medical reports. It never accepts a facility filter. Both endpoints use attachment delivery and `Cache-Control: no-store, private`. Set `PUPPETEER_EXECUTABLE_PATH` to a verified Chrome or Chromium executable in deployments. On Windows development machines only, when that variable is unset and Puppeteer's bundled browser cannot start, the API also attempts an installed Microsoft Edge executable before returning the renderer-unavailable response.

`GET /api/admin/search?type=appointment|patient|doctor|nurse|staff&q=…&facilityId=…` searches only an active facility authorized for the signed-in operational role. Doctor may search appointments, patients, staff, and nurses; nurse may search appointments, patients, and doctors; staff may search appointments, patients, doctors, and nurses; root/admin may search all five. Patient results are limited to identity and facility visit counts/dates. The endpoint searches before limiting results to 50 and rejects unauthorized categories. Patient Find Care's protected `GET /api/directory/search?type=doctor|facility&q=…` accepts an empty keyword to list the available selected category, or a full name, individual name, or specialization to filter doctors. Public care discovery uses `GET /api/public/directory/search?type=doctor|facility&q=…`, which is limited to active doctors or facilities, accepts an empty keyword or at least three keyword characters, matches doctor full names and specializations, and returns only its explicit privacy-safe directory fields: facility name, type, address, associated doctors, and specializations.

`POST /api/public/contact` accepts a name, reply email, subject, and short message for the public Contact Us form. It validates bounded text, requires a one-time server-signed human-verification challenge, limits each client IP to three requests per 15 minutes, and silently accepts a hidden honeypot value to avoid helping automated abuse. It sends only to the server-side `SUPPORT_EMAIL` inbox with the visitor address as reply-to; the support address is never returned to browsers. It must not be used for patient, clinical, account, or emergency information.

The API is an Express 5 and TypeScript service for authentication, role-protected dashboards, and protected CRUD operations over the MedQueue data models. It uses Drizzle ORM with PostgreSQL and signs short-lived HS256 JWT access tokens.

Doctor identity is normalized through the linked `users` and `person` records. The `doctors` table stores doctor-specific specialization and active-state data only; API appointment and availability responses continue to provide doctor name fields from the linked person profile.

Local demo accounts use `DEMO_SEED_PASSWORD` (at least 12 characters), generated first and last names from `@medqueue/utils`, and synthetic avatar URLs. This is development-only seed data and must never be used in production.

## Documentation

- [Contributor guidance](AGENTS.md) describes source boundaries, security constraints, and required validation.
- [ADR 0001](docs/adr/0001-appointment-conflicts-and-active-facilities.md) records appointment conflict and active-facility safeguards.
- [ADR 0002](docs/adr/0002-api-documentation-baseline.md) records this API documentation baseline and where its operational contracts live.
- [Interactive API reference](http://localhost:3001/api-docs) serves standard Swagger UI locally by default. Its OpenAPI document is available at `/api-docs/openapi.json`; the overview explains public, patient, facility, doctor, and root scopes; bearer authentication; request safety; and Try it out boundaries. Every registered route begins with an explicit operation type (such as authorized facility, root-only, or patient-owned), followed by its authorization requirement, known path/query parameters, request guidance, and intentional response descriptions. Only use approved development data when trying requests. Swagger is disabled when `NODE_ENV=production` unless `SWAGGER_ENABLED=true`; when enabled in production, it must be internal and protected independently from the portal.

## Setup and environment alignment

From the repository root, install workspace dependencies:

```powershell
pnpm install
```

Create `apps/api/.env` locally:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
JWT_SECRET=replace-with-a-random-secret-of-at-least-32-characters
# Optional runtime settings
PORT=3711
PUBLIC_APP_URL=http://localhost:3710
# Optional: the public origin of this API, when it differs from PUBLIC_APP_URL. Template images with an absolute
# /api/template-assets/<id> URL on this origin (or PUBLIC_APP_URL's) survive template sanitizing; no other host does.
PUBLIC_API_URL=
EMAIL_FROM="MedQueue Flow <no-reply@example.com>"
SUPPORT_EMAIL=support@example.com
RESEND_API_KEY=replace-with-a-Resend-API-key
PUPPETEER_EXECUTABLE_PATH=/path/to/chrome
SWAGGER_PORT=3001
SWAGGER_ENABLED=false
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_DAYS=30
CORS_ORIGIN=http://localhost:3710
TRUST_PROXY=false
PORTAL_VISUALS_PATH=/path/to/persistent/portal-visuals.json
```

`DATABASE_URL` and a `JWT_SECRET` of at least 32 characters are required for authentication. `REFRESH_TOKEN_EXPIRES_DAYS` controls the 1-to-90-day remembered-session window (30 by default). Apply the access session version migration before activating the API. The default access JWT lifetime is 15 minutes unless overridden. Logout and password changes revoke existing access and refresh tokens. See [ADR 0119](../../docs/adr/0119-rotating-refresh-tokens-and-remembered-sessions.md). The API stores only a SHA-256 hash of each one-at-a-time refresh token, rotates it on `/auth/refresh`, and sends the raw value only in an `HttpOnly`, `SameSite=Lax` cookie; use HTTPS in production so the cookie is marked `Secure`. Set `RESEND_API_KEY` and `EMAIL_FROM` to deliver the approved Template Manager emails: patient and facility welcome messages, facility-member welcomes, doctor schedule notices, manual appointment updates, and author-only fixture samples. The underlying registration, member-assignment, and schedule workflows still succeed if email delivery is disabled or fails. Set `PUPPETEER_EXECUTABLE_PATH` when the deployment uses a system-installed Chrome/Chromium binary. The API runtime reads `PORT` and defaults to `3000`. Swagger UI runs separately on `SWAGGER_PORT`, which defaults to `3001`; leave it distinct from `PORT` so the documentation server can start. It is disabled by default in production; only set `SWAGGER_ENABLED=true` for an internal deployment with its own access controls and CSP review. Its generated OpenAPI document targets the API server configured by `HTTP_PROTOCOL`, `DOMAIN_NAME`, and `PORT`.

`PORTAL_VISUALS_PATH` is a server-only writable JSON file used for the root-managed Visuals tool. The API serves its resolved values only to administrator and root sessions; only root can save it. Place it on persistent storage in every deployment so shared page-header and theme-switch controls survive API restarts. The bundled Compose profile stores it in `/data/portal-visuals.json` on the `api_data` volume.

### Environment changes required before deploying this release

Deployments keep the server's existing `.env` files and never add new variables, so these must be handled **by hand in the server's existing `apps/api/.env` before the release is deployed**:

- **`PUBLIC_API_URL` (add it).** Set it to the public HTTPS origin of the API only, with no path and no trailing slash, for example `PUBLIC_API_URL=https://api-medqueue.napps.fyi`. Without it, absolute template-image URLs on the API origin (`https://<api-origin>/api/template-assets/<id>`) are stripped when a template is saved. Leave it empty or unset only when the API is served from the same origin as `PUBLIC_APP_URL`.
- **`CAPTCHA_SECRET` or `JWT_SECRET` (confirm one is set).** The API now refuses to start unless at least one of them is present (ADR 0159). A server that already has `JWT_SECRET` needs no change; do not paste real secret values into tickets, logs or documentation.

Restart the API after editing `.env` so the new values are read.

## Local production profile

`apps/api/.env.prod` contains the non-secret runtime profile for the public Cloudflare Tunnel deployment: production mode, loopback port 5000, `https://api-medqueue.napps.fyi`, the `https://medqueue.napps.fyi` browser CORS origin and app URL, trusted-proxy handling, Philippine time, disabled Swagger, and persistent upload-policy and portal-visuals locations. Its bundled `./dist/data/*.json` storage paths are relative to `apps/api`, which is the working directory used by the production scripts. It intentionally excludes `DATABASE_URL`, `JWT_SECRET`, email credentials, and browser paths. Supply those values through the process manager or the ignored `apps/api/.env` file.

Run `pnpm --filter @medqueue/api build:prod` to compile the API, bundle every required country and Philippine directory JSON fixture under `dist/database/seeds/json`, and copy the non-secret production profile to `dist/.env`. `pnpm --filter @medqueue/api prod:start` starts the emitted server with that profile, and `pnpm --filter @medqueue/api prod:worker` runs appointment expiry separately. Run `pnpm --filter @medqueue/api prod:db:migrate` only after a successful production build; it invokes Drizzle through Node with `./dist/.env` loaded, while database credentials remain securely supplied by the production process environment. `pnpm --filter @medqueue/api prod:db:seed` runs the production baseline seeder from the emitted artifact. Local dependency installation provisions Puppeteer's Chrome binary; the Docker image sets `PUPPETEER_SKIP_DOWNLOAD=true` and uses its installed system Chromium instead, avoiding a duplicate browser download.

For a server that should receive only the API runtime, run `pnpm bundle:production` from the repository root. This recreates `production/api` with only the emitted build, SQL migrations, the local `@medqueue/utils` runtime package and its vendor installation source, deployment-only package scripts, Drizzle configuration, and an API/expiry-worker PM2 ecosystem file. The utility package is emitted as ESM, preserving its named exports for the API's ESM runtime. The deployment `package.json` lists all third-party runtime dependencies and targets the utility package through `file:./vendor/medqueue-utils`, so copy the directory to a Node.js 22+ server, run `npm install --omit=dev`, securely provide required secrets, then run `npm run db:migrate`, `npm run prod:db:seed` when the approved production baseline is required, and `npm run pm2:start`. The bundled seed command loads `dist/.env` and executes only the baseline production seeder; it must not be used for synthetic development fixtures or patient data. The bundle excludes source, tests, documentation, development scripts, and third-party modules.

## Docker Compose local runtime

The repository-root `compose.yaml` builds this API from `apps/api/Dockerfile`, then runs it with PostgreSQL, the appointment-expiry worker, and the web portal. Its image installs Chromium and sets `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`, so authorized PDF report rendering works without a host browser installation.

Copy `docker/.env.example` to the ignored `docker/.env`, replace `POSTGRES_PASSWORD` and `JWT_SECRET`, and run `docker compose up --build -d` from the repository root. The migration service completes before the API and worker start. The database, protected uploads, and upload-policy file each use a named volume; do not remove those volumes unless intentionally resetting local data.

Run `docker compose --profile seed run --rm seed` once for a newly created local database. The `seed` service is excluded from ordinary starts so it does not rerun on restarts. It creates development-only sample data and must never run against a database containing real patient data.

## Appointment expiry worker

Run `pnpm --filter @medqueue/api appointments:expiry-worker` in a separate terminal, session, or process to cancel appointments that remain `pending` or `confirmed` from any calendar date before today in Asia/Manila (the `TIMEZONE` variable is ignored; see ADR 0158). It does not cancel appointments scheduled today or in the future. Pending appointments receive `Not confirm by Facility`; confirmed appointments the patient arrived for but no doctor saw receive `Arrived but not seen`; other confirmed appointments receive `No show`. The whole run is one transaction: it also cancels pending referrals from the visit (writing a `source-cancelled` event with no actor and notifying the receiving doctor) and pending relocations, notifies the patient, and writes a facility live event. The worker runs once when it starts and then every five minutes by default. Set `APPOINTMENT_EXPIRY_INTERVAL_MS` to a whole-number millisecond interval of at least 1,000 to choose another interval, for example `APPOINTMENT_EXPIRY_INTERVAL_MS=60000 pnpm --filter @medqueue/api appointments:expiry-worker`.

The update is one parameterized PostgreSQL statement that excludes soft-deleted rows and only matches the two active statuses. It uses row locking with `skip locked`, so multiple independently started workers can share the database without overwriting cancellation reasons or processing the same appointment twice. Terminal logs show successful cancellations in green, check summaries and startup in cyan, skipped checks and shutdown in yellow, and failures in red. A failed check is caught and retried after the configured interval, so a transient database or network error does not terminate the worker. Set the standard `NO_COLOR` environment variable to disable ANSI color. Logs show each changed appointment's reference code (or ID), date, transition, and cancellation reason, followed by aggregate counts; they never contain patient information.

`GET /api/avatars/initials?seed=Maria%20Santos` is public and returns a standalone SVG avatar with `MS` inside a deterministic color. `seed` must contain at least one letter or number and is limited to 120 characters. The endpoint reads no accounts or uploaded avatar files and sends `Cache-Control: no-store`; use it only with a name or label the requester is allowed to disclose.

Keep the web workspace configuration aligned with this service: `PORT=3711` pairs with `VITE_API_URL=http://localhost:3711/api`, and `CORS_ORIGIN=http://localhost:3710` pairs with the Vite development port. When `CORS_ORIGIN` is absent, the API uses that same `http://localhost:3710` local-development origin. Express is the sole owner of credentialed CORS headers and preflight responses; the separate Windows Nginx API host must proxy those responses unchanged. Set `CORS_ORIGIN` to the approved comma-separated browser-origin allowlist; do not use `Access-Control-Allow-Origin: *`, because credentialed browser requests require an explicit origin. Copy `.env.example` to `.env` locally; never commit it or use development credentials in production.

Patient accounts can list their own appointments and cancel only their own pending or confirmed appointments through the patient portal endpoint. Each patient-owned appointment response includes its recorded diagnosis and prescription when an outcome exists; the API derives ownership from the authenticated user and never accepts a patient identifier for this disclosure.
`POST /api/appointments/mine` and `POST /api/admin/appointments` also accept an optional boolean `isFollowup`; absent values are stored as `false`. The API rejects non-boolean values. Appointment confirmation writes the authenticated operational user's ID to `appointments.confirmed_by_id` in the same status transition, and authorized facility appointment details return the follow-up flag and confirmer display name.
`POST /api/appointments/mine` and `POST /api/admin/appointments` accept an optional `patientComplaints` string. The API trims it, stores null for blank input, rejects non-text or values above 2,000 characters, and returns it only in the patient's own appointment list and authorized facility appointment details. Apply the additive `patient_complaints` migration before deploying the forms. Patient accounts can read and update their own linked `person` details with `GET` and `PUT /api/profile/mine`. Both routes require the patient role and derive the record from the authenticated user ID, not from a request parameter. The update validates and whitelists editable personal fields, updates the account display name in the same transaction, and needs no database migration. The JWT name claim remains unchanged until the next sign-in. Every authenticated role can upload one cropped profile image through `POST /api/account/avatar`. The endpoint accepts exactly one 5 MB-or-smaller JPEG, PNG, or
WebP upload only from the configured web origin, validates the real image data, writes 64px, 128px, and 256px JPEG renditions under `src/public/uploads/avatars`, and records an opaque API URL in `users.avatar_url`. Invalid uploads receive intentional 400 responses; unexpected storage or database failures use the normal API error handler. `GET /api/avatars/:assetId?size=64|128|256` requires both a valid bearer token and that user's current avatar URL; it never exposes a storage path or another user's image. The upload directory is ignored by Git and must be writable by the API process.
`GET /api/doctor/appointments/today?facilityId=…` lists the current doctor’s appointments at the active assigned facility using the Philippine calendar, plus ongoing consultations they attend from previous days. `GET /api/admin/appointments/daily-queue?facilityId=…` lists all current-day statuses at an admin’s active assigned facility. Both return `{ rows, hasOngoing }` without pagination. Queue-in requires the signed-in doctor to be the appointed doctor and checks the facility, date, referral access, and ongoing-consultation status. Existing ongoing visits stay available to the attending doctor.

`GET /api/doctor/appointments/:appointmentId/consultation?facilityId=…` is available only to the attending doctor for an ongoing or completed consultation at an active assigned facility. It returns the current appointment outcome, the optional patient complaint saved for that appointment, and all recorded outcomes for that patient at the same facility, newest appointment first, including appointment reference/date, outcome creation time, and doctor specialization. `PUT` on the same path accepts `{ facilityId, diagnosis, prescription }` only while the appointment is ongoing; it creates the first outcome and later updates the same record. Both clinical fields accept legacy plain text or a constrained Tiptap document, must contain clinical text, and are capped at 5,000 stored characters. The unique `appointment_outcomes.appointment_id` constraint ensures one outcome per appointment. Deploy the API migration before the web UI; completed consultations are read-only.

`PUT /api/nursing/appointments/:appointmentId/vitals` accepts an authorized facility ID and clinical intake values for today's confirmed or ongoing appointment. It upserts one vital-sign record per appointment, so a later nurse or staff correction updates the same record. The API validates finite numeric vital values and safely trims optional clinical text before persistence. New records store the authenticated recorder in `appointment_patient_vitals.user_id`; corrections preserve the original intake recorder. Authorized patient, facility, and root appointment-detail responses return the recorder display name when available. Apply migration `20261017160000_appointment_vitals_recorder` before deploying this API change; legacy vital rows intentionally remain unassigned.

`PUT /api/doctor/appointments/:appointmentId/vitals` accepts the same measurements and facility ID. The API checks active facility access, attending doctor ownership, and ongoing status while locking the visit for the upsert. The response includes the saved measurements. Both routes use the same vital-sign record and preserve the original recorder on corrections.

`AppointmentSeed` gives every seeded patient one to five development appointments with distinct workflow states. The combined fixture set always includes pending, confirmed, ongoing, completed, and cancelled appointments. Confirmed, ongoing, and completed visits have vitals; completed visits have a clinical outcome; cancelled visits have a reason and timestamp; and one to five pending visits record a reschedule reason. Each active demo facility receives current-day ongoing and completed Clinical Intake examples with vitals, and the completed example has an outcome. On an existing development dataset, a rerun adds only these missing clinical-intake repair fixtures. Appointment cancellation endpoints persist `cancelled_at` with the cancellation status and reason.

The endpoint filters status before returning rows and includes the appointed doctor name and specialization. `POST /api/doctor/appointments/:appointmentId/queue-in` allows an assigned doctor to advance any confirmed facility visit to ongoing only when that doctor has no attended ongoing visit at the facility today; `POST /api/doctor/appointments/:appointmentId/complete` advances only that doctor's attended ongoing visit to completed after an `appointment_outcomes` record exists. Both accept `{ "facilityId": number }`, require an active assigned facility and today's appointment, and return 409 for invalid transitions. `POST /api/doctor/appointments/:appointmentId/cancel` accepts `{ "facilityId": number, "reason": string }` and changes only this doctor's confirmed appointment today to `cancelled`; the trimmed reason is required and limited to 500 characters. Cancellation retains the record and returns 409 for a stale or invalid status. No migration is needed. Doctor dashboard
appointment previews count confirmed and ongoing visits for this doctor and facility on the Philippine local date; upcoming schedules exclude sessions already ended on that date. Dashboard metric cards use facility-wide counts instead.

Root and facility patient consultation endpoints accept optional `dateFrom` and `dateTo` filters. Omitted filters are safely treated as unbounded rather than as invalid PostgreSQL date values.

## Clinical encryption

See the [full cryptographic design and production backfill runbook](../../docs/crypto-documentation.md) and [ADR 0137](../../docs/adr/0137-production-clinical-encryption-backfill.md) for operational prerequisites, failure recovery, and validation.

The API encrypts `appointments.patient_complaints`, `notes`, `cancel_reason`, and `reschedule_reason`; `appointment_outcomes.diagnosis` and `prescription`; and `appointment_patient_vitals.alergies`. The existing database spelling `alergies` is intentional. Names, addresses, contact details, numeric vitals, blood pressure/glucose, uploaded files, notification copies, and scheduling fields are outside this initial field-encryption scope. Continue using storage/backup encryption, TLS, and portal authorization. Encrypted narratives cannot support SQL plaintext search, ordering, or aggregation; decrypt only the records an authorized request needs. Existing search does not search these clinical columns.

`DATA_ENCRYPTION_KEY_FILE` names a server-only file with exactly 64 hexadecimal characters encoding 32 random bytes. Relative paths use the API process working directory. The development default `../../secrets/crypto.txt` points to the repository-root file. Run `pnpm --filter @medqueue/api crypto:keygen` once; the command refuses to replace existing material. `DATA_ENCRYPTION_KEY_ID` identifies the active key in each ciphertext envelope. API and expiry-worker startup fail if the configured key cannot be loaded. Neither keys nor their contents belong in Git, frontend configuration, images, logs, or database tables. SQL parameter logging is disabled even when legacy `DRIZZLE_DEBUG` is set.

Restrict the file to the API service account (`chmod 600` on Unix; remove inherited access and grant only the service identity and necessary system administrators on Windows). Use a distinct key per environment, an absolute path in production, and persistent read-only secret mounts where available. Compose mounts the host `secrets/crypto.txt` at `/run/secrets/clinical_key` for the API, worker, and development seed service. Docker build context and Git exclude `secrets/`. Production bundles exclude it too: securely provision the key separately and set its absolute file path in the process environment.

Each non-null value uses AES-256-GCM, an independently random 96-bit nonce, a 128-bit authentication tag, and a version/key ID envelope. Table/column context is authenticated to prevent substitution between clinical columns. This does not bind records to individual row IDs. Nulls remain null; empty strings are encrypted. Tampered ciphertext and unknown keys fail closed with generic errors. Legacy unencrypted values remain readable during rollout, so the backfill is required to finish protecting existing records. Drizzle `clinicalText` columns cover model, seed, and transaction writes; raw SQL portal/report responses use `decryptClinicalResult`, including nested JSON.

Run these commands from the repository root:

```sh
# Inspect and authenticate all existing encrypted values; do not write.
pnpm --filter @medqueue/api crypto:migrate
# Encrypt legacy values in batches of 100 rows; rerunning resumes safely.
pnpm --filter @medqueue/api crypto:migrate --apply --maintenance-confirmed --backup-confirmed
# Equivalent command for an existing built deployment.
pnpm --filter @medqueue/api prod:crypto:migrate --apply --maintenance-confirmed --backup-confirmed
```

Before applying: take a protected database backup, verify recovery access to the key, and stop all old API/worker/seed processes that could still write plaintext. The command requires explicit `--maintenance-confirmed` and `--backup-confirmed` acknowledgements for writes. It acquires an advisory lock, validates schema layout, authenticates the entire dataset before writing, uses 5-second lock and 30-second statement timeouts, and verifies zero remaining candidates after applying. `--batch-size=1..500` controls row batches (default 100). These flags do not stop services or create backups. The command changes stored values and advances `updated_at` through the existing database trigger. It includes soft-deleted records, authenticates already-encrypted records, commits each batch, and logs only aggregate counts. A failed batch rolls back; earlier batches remain committed and a rerun resumes. Afterward rerun without `--apply`: zero values should need encryption. Deploy/restart the updated API and worker together. Do not roll back to older application code against encrypted rows. Historical backups and PostgreSQL WAL can still contain legacy plaintext; protect and expire them under the deployment's retention policy.

For rotation, keep the old key file, create a new file using the source command `crypto:keygen <new-path>` (in a standalone bundle use `node scripts/generate-encryption-key.mjs ./secrets/crypto-v2.txt`), change the active path and ID, and set `DATA_ENCRYPTION_PREVIOUS_KEY_FILES` to a JSON map such as `{"local-v1":"/run/secrets/crypto-old.txt"}`. Every instance must retain old-key access before new-key writes start. With writers stopped, run `crypto:migrate --apply --rotate --maintenance-confirmed --backup-confirmed` and restart the updated instances. Keep old keys for as long as backups encrypted under them must be recoverable; retire old online access only after verification. Rotation skips values already using the active key, making repeated rotation idempotent. The database stores key IDs and encrypted values, never plaintext keys. Recovery requires both a database backup and the corresponding keys: restore them in an isolated environment and verify reads before reopening service.

Application ciphertext does not protect against a compromised API identity with key access. Passwords retain their existing one-way password hashing.

### Standalone production bundle setup

Production supports the same file-based encryption as development; no AWS account or cloud key service is required. The bundle includes `scripts/generate-encryption-key.mjs` and a deployment `.env.example` pointing to `./secrets/crypto.txt`. From the deployed API directory:

```sh
cp .env.example .env
# Fill in the deployment database, authentication, and other environment settings.
npm run crypto:keygen
npm run crypto:migrate
# After verifying backups/key recovery and stopping old writers:
npm run crypto:migrate -- --apply --maintenance-confirmed --backup-confirmed
npm run pm2:start
```

The key-generation command creates `<deployed-api>/secrets/crypto.txt` and refuses to overwrite it. Keep `.env` and `secrets/` persistent when replacing application bundles; the bundle never carries your development key. `DATA_ENCRYPTION_KEY_FILE="./secrets/crypto.txt"` resolves from the deployed API working directory used by PM2. Generate a separate key for a fresh production database. If moving an already-encrypted database, provision its existing key and matching ID before migration or startup, then rotate deliberately if desired. Keep a protected recovery copy and grant only the production service identity the necessary read access.

## Common commands

Run these from the repository root:

| Command                                                    | Purpose                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev:api`                                             | Start the API with nodemon.                                   |
| `pnpm --filter @medqueue/api db:pull`                      | Pull the schema, then generate a migration and entity models. |
| `pnpm --filter @medqueue/api db:create-migration`          | Generate a Drizzle migration from schema changes.             |
| `pnpm --filter @medqueue/api db:migrate`                   | Apply pending Drizzle migrations.                             |
| `pnpm --filter @medqueue/api db:truncate`                  | Destroy the local database schemas; then run `db:migrate`.    |
| `pnpm --filter @medqueue/api db:seed`                      | Seed local development data.                                  |
| `pnpm --filter @medqueue/api db:seed:heavy-load`           | Seed a disposable large synthetic load-test dataset.          |
| `pnpm --filter @medqueue/api db:seed:production`           | Seed only production baseline definitions and root admin.     |
| `pnpm --filter @medqueue/api build`                        | Compile the API to `dist/` as Node.js ESM.                    |
| `pnpm --filter @medqueue/api prod:start`                   | Start the built API with `dist/.env`.                         |
| `pnpm --filter @medqueue/api prod:worker`                  | Run the built appointment-expiry worker with `dist/.env`.     |
| `pnpm --filter @medqueue/api prod:db:migrate`              | Apply migrations with the built production profile.           |
| `pnpm --filter @medqueue/api prod:db:seed`                 | Seed the built production baseline.                           |
| `pnpm --filter @medqueue/api run puppeteer:install:chrome` | Download Chrome for Testing directly through Puppeteer's CLI. |

## Contributor principles

- Keep routes, controllers, services, models, and middleware separated as described in [Structure](#structure).
- Validate untrusted input at the boundary, use Drizzle or parameterized SQL, and return deliberate 4xx responses. Let unexpected failures reach the shared error handler.
- Preserve appointment ownership and state-transition rules, role checks, and facility scoping. Read the applicable ADR before changing those boundaries.
- Add focused tests for non-trivial pure logic, format changed source, and run the API build before submitting changes.

## Security and privacy

Do not commit or log database URLs, JWTs, secrets, real patient data, raw SQL, or raw database errors. `db:truncate` drops both the Drizzle metadata schema and the PostgreSQL `public` schema, permanently removing all application data and migration history. Run it only against an approved disposable local database, then immediately run `db:migrate` (and optionally `db:seed`); never use it for production or any database containing patient data. Use least privilege: patients access only their records, operations users access only authorized facilities, and root access is database-wide only for the root role. Development seeds and their fixed demo password are local-only and must never be deployed to production.

## HTTP API

| Method | Path                   | Description                                                                             |
| ------ | ---------------------- | --------------------------------------------------------------------------------------- |
| `GET`  | `/api/health`          | Public, non-cacheable liveness response with no persistence or configuration details.   |
| `POST` | `/api/auth/login`      | Validate credentials, issue a signed JWT, and set a rotating refresh cookie.            |
| `POST` | `/api/auth/refresh`    | Exchange the HttpOnly refresh cookie for a new short-lived JWT and rotated cookie.      |
| `POST` | `/api/auth/logout`     | Revoke the matching refresh token and clear its cookie.                                 |
| `GET`  | `/api/dashboard/:role` | Return the authenticated user's dashboard identity when the token role matches `:role`. |

Send access tokens with `Authorization: Bearer <token>`. The API validates JWT issuer, audience, expiry, signature, and role, then verifies the user and role assignment are still active. Logout revokes the refresh token, while an already-issued access JWT remains valid only until its short expiry.

### Protected resources

Each modeled resource is available under `/api/resources/:resource` with the following routes:

| Method   | Path                                          | Description                    | Access                        |
| -------- | --------------------------------------------- | ------------------------------ | ----------------------------- |
| `GET`    | `/api/resources/:resource?page=1&pageSize=25` | Return a bounded page of rows. | Any active authenticated user |
| `GET`    | `/api/resources/:resource/:id`                | Return one row.                | Any active authenticated user |
| `POST`   | `/api/resources/:resource`                    | Create one row.                | `root` or `admin`             |
| `PUT`    | `/api/resources/:resource/:id`                | Update one row.                | `root` or `admin`             |
| `DELETE` | `/api/resources/:resource/:id`                | Physically delete one row.     | `root` or `admin`             |

Available `:resource` values are `appointments`, `countries`, `doctor-facilities`, `doctors`, `doctor-schedules`, `facilities`, `organizations`, `people`, `ph-barangays`, `ph-municipalities`, `ph-postal-codes`, `ph-provinces`, `ph-regions`, `recurring-appointments`, `roles`, `specializations`, `staff-facilities`, and `user-roles`.

The root-only organization directory is available at `GET /api/root/organizations`. Organization creation at `POST /api/root/organizations` requires a structured contact address: province, municipality or city, barangay, and address line 1; address line 2 is optional. The directory response composes these fields into a readable contact address and is also recognized by the generic root-directory dispatcher, preserving the same paginated search response when the route is resolved through that dispatcher.

`GET /api/public/network` accepts an optional, bounded `search` term and returns only active facilities matching their name, address, city or province, or an available specialization. Its responses remain privacy-safe and may be used by both the public and patient Our Network pages.

Writes to `roles` and `user-roles` require the `root` role. All write endpoints reject empty bodies and server-managed fields (`id`, `createdAt`, `updatedAt`, and `deletedAt`). Pagination defaults to page 1 with 25 rows and limits `pageSize` to 100.

### Administrative user provisioning

`POST /api/resources/users` provisions an account through the `UserModel.create` transaction and requires the `root` role. Supply `person`, `user`, and `userRole` objects. The `user` object must contain `emailAddress`, `displayName`, and a plain-text `password` of at least 12 characters; the API hashes the password and assigns `isActive` and `createdAt`. The request must not supply linked-record IDs, `personId`, `userId`, or `passwordHash` because the transaction creates and links those values.

The authentication middleware validates both the JWT and the current database account state before the request reaches a controller. Therefore, a token no longer grants access when its user is disabled, deleted, or no longer holds its claimed role.

### Dashboard directories

`GET /api/admin/appointments` provides facility-authorized appointment search and pagination for root, admin, doctor, nurse, and staff roles. `GET /api/admin/appointments/today` provides the same authorized, paginated register across all appointment statuses on the current `Asia/Manila` calendar date; it accepts `facilityId`, pagination, search, visit type, and sorting but no client-provided date or status filter. `GET /api/admin/appointments/:appointmentId` provides authorized details. Facility-wide admin appointment actions remain restricted to root, admin, and staff; doctors use their separate queue-in, attending-doctor completion, and confirmed-only cancellation endpoints. Only pending and confirmed appointments may be cancelled; cancellation retains the record and sets its status to `cancelled`. Cancellation requests may omit a reason for pending appointments, but confirmed appointment cancellations require a non-empty reason. Patient booking and its facility notification commit together. Confirmation commits with a private patient notice and the existing facility notification. Patient appointment creation rejects duplicate non-cancelled appointments for the same patient, date, and time and returns the existing appointment summary with a conflict response. Facility selection and appointment creation are limited to active facilities; the API rechecks facility activity when saving a booking.

`GET /api/root/:kind/:id/edit` and `PUT /api/root/:kind/:id/profile` are root-only account-management endpoints for users, patients, doctors, nurses, and staff. They return and update the allowlisted personal identity, demographic, contact, display-name, and email fields without returning password hashes. `POST /api/root/:kind/:id/password` performs an administrative password reset with a new password of at least eight characters and revokes remembered sessions. `PUT /api/root/:kind/:id` edits a facility's name, `streetAddress`, `mobileNumber`, `landlineNumber`, `emailAddress`, `openTime` and `closingTime` (any validated subset; closing must be later than opening), or a pending appointment's date and time. `GET /api/dashboard/nurse/schedules` (nurse only) returns the nurse's own paired doctor schedules, with no patient data, for up to 62 days. `POST /api/auth/register` and `POST /api/contact` consume a single-use captcha challenge; the contact limit is per sender email plus a global cap, never per IP. Announcement HTML is rebuilt from an allowlist on save. `DELETE /api/root/:kind/:id` retires users, patients, doctors, nurses, and staff without erasing historical data: it marks the linked account inactive and soft-deleted, clears remembered sessions, soft-deletes the linked person and doctor record when applicable, and deactivates any applicable doctor or staff facility assignment. `POST /api/root/:kind/:id/restore` requires the signed-in root user's current password and reverses that root retirement, including the linked account, person, doctor record, and affected facility assignments. Root users cannot retire their own account. `PUT /api/admin/appointments/:appointmentId` requires an authorized facility ID and can reschedule only that facility's pending appointment. Neither endpoint changes appointment status or clinical records.

The appointment list accepts an optional `status` of `pending`, `confirmed`, `ongoing`, `completed`, or `cancelled`; filtering occurs before pagination.

`GET /api/admin/directory/patients`, `GET /api/admin/directory/doctors`, `GET /api/admin/directory/nurses`, and `GET /api/admin/members` accept `page`, `pageSize`, and optional `search` query parameters. Each returns `{ rows, page, pageSize, total, totalPages }`; `search` is limited to 100 characters and is applied by PostgreSQL before pagination. The patient directory requires an authorized `facilityId`, is available only to root, administrator, and doctor roles, and lists only patients with an appointment history at that facility. Doctors, nurses, and members remain facility-scoped to root and administrator roles.

Only root and administrator roles may view, search, edit, or call `DELETE /api/admin/members/:userId`. The endpoint removes the user's role-specific assignment from the selected facility and never physically deletes the account: doctors are removed from `doctor_facilities`; administrators, nurses, and staff are removed from `staff_facilities`.

Root and administrator roles can submit up to 100 selected records to `DELETE /api/admin/directory/doctors`, `DELETE /api/admin/directory/nurses`, or `DELETE /api/admin/members`. Each bulk operation removes only active-facility assignments.

Accounts have one active role. PostgreSQL enforces that invariant with a partial unique index on `user_roles.user_id` for rows whose `deleted_at` is null, so it also applies to direct root-only `user-roles` resource writes. Member provisioning reuses an active existing account only when the requested role matches, reports that reuse, and adds the role-specific facility assignment. Patient registration rejects an existing email and asks the user to sign in. Resolve any existing multiple-active-role accounts before applying `20260916090000_single_active_user_role`. See [ADR 0018](../../docs/adr/0018-database-enforced-single-active-user-role.md).

`GET /api/admin/members` returns each member account once with its active role in the `role` field.

### Member provisioning

`POST /api/admin/members` performs one transaction. New accounts receive a person, user, role, and facility assignment. Existing active accounts are reused by email only when their existing role matches. `admin`, `staff`, and `nurse` roles receive `staff_facilities` rows for the selected facility. `doctor` roles receive `doctor_facilities` rows and require a valid specialization ID. These facility assignments are never a substitute for deleting an account.

## Database models

The Drizzle schema is in `src/database/migrations/schema.ts`; generated migrations are in `src/database/migrations/`. Table-backed models in `src/app/models/` expose static `findAll`, `findPaginated`, `findById`, `create`, `update`, and `deleteById` methods through the shared `CrudModel`.

Pagination uses `{ page, pageSize }`, defaults to page 1 with 25 rows, and caps `pageSize` at 100. `deleteById` physically deletes a record, so API handlers must enforce authorization and retention requirements. `UserModel` also contains authentication-specific methods that must retain their existing contracts. Its custom `create` method runs a single transaction: create the person, create the user with that `personId`, then create the user-role assignment with that `userId`. It returns the inserted `user_roles.id`.

Public model operations use JSDoc to document their purpose, parameters, return values, and a short usage example. Table-specific facades delegate standard contracts to `CrudModel`, where the shared operation details are documented. Facilities store `facilityTypeId`, mapped to PostgreSQL's `facility_type_id` foreign key. The human-readable type belongs to `facility_types`; directory and report queries join that table and continue to return its name as `facilityType` or `Type` for clients. Apply migration `20260926211756_dusty_mikhail_rasputin` to create lookup rows from legacy enum values, backfill each facility, and retire the former enum column.

## Structure

```text
src/
  app/                 CRUD, auth, dashboard, and user controllers; middleware; models; JWT services; standalone workers
  database/            Drizzle connection, schema, migrations, and seeds
  lib/                 route registration helper
  routes/              authentication, dashboard, and protected-resource registrations
  index.ts             Express configuration and API startup
```

Validate request data at the route/controller boundary, use Drizzle or parameterized SQL, and never log credentials, JWTs, connection strings, or real patient data.

## Development seed data

`db:seed` first creates roles, 249 countries, the Philippine administrative directory, the six standard facility types, common doctor specializations, the five canonical announcement types, six protected facility template definitions, and 11 protected root template definitions from the template/file-management migration. Template defaults set an explicit black text color so their authored content is legible in the Template Manager and PDF output. The announcement-type seeder is idempotent by immutable code and never overwrites an existing category; it restores the News, Notice, Emergency, Advisory, and Event catalogue for local environments. The facility and root template seeders are idempotent by immutable slug and never overwrite an existing definition or customization, except that they restore the canonical default only when a legacy invalid `{{true}}` or `{{null}}` editor-placeholder token is present. After demo data, `FacilityTemplatesSeed` reconciles every missing facility-definition assignment without replacing a facility's independent template content; the migration trigger and root facility-creation transaction also provision those assignments for each newly added facility. `FacilityTypesSeed` adds Clinic, Hospital, Hospice Home, nursing home, Birth Center, and Rehabilitation Center with concise, type-specific descriptions without replacing existing rows. `PhilippinesSeed` validates source relationships then inserts the 17 regions, 82 provinces, 1,634 municipalities, and 42,046 barangays in that foreign-key order inside one transaction. It then creates a development administrator and, only when its marker account is absent, a transactional sample directory: two named organizations with five named facilities and reserved `.test` contact addresses; 100 patients, 20 doctors, 40 nurses, five administrators, and five staff members. Every seeded user has a distinct person record, a random city/province pair taken from the connected municipality/province source data, and an `/api/avatars/initials` SVG URL derived from their name. Staff and administrators receive active facility assignments; doctors receive active doctor-facility assignments with a seeded specialization, and some receive a second distinct facility assignment.
`DoctorScheduleSeed` derives schedules from active doctor-facility assignments, and the schedules endpoint enforces that relationship again, returning only rows for the requested active facility plus facility context for calendar clients. It creates mostly 2–5 consecutive-day blocks with 07:00–09:00 morning or 15:00–17:00 afternoon starts and 5–15 slots. The separate idempotent `AppointmentSeed` gives every seeded patient one to five appointments with non-repeating statuses and valid active doctor-facility assignments. It selects an active nurse or staff member assigned to the same facility for each confirmed workflow record, stores that operator as `confirmed_by_id`, and records the same operator for each clinical vital sign; historical and heavy-load fixtures follow the same rule. It creates the full workflow mix, outcomes for completed visits, meaningful cancellation reasons, and one to five pending reschedules with reasons. It also ensures each eligible facility has current-day ongoing and completed clinical-intake examples, repairing older demo data with only missing fixture rows. `NotificationSeed` then creates one idempotent facility-scoped inbox/realtime notification for each seeded facility membership and appointment through the standard notification service, using the production mutation types and privacy-minimized copy. Each stage can repair a prior incomplete run without duplicating notifications.

Seeded demo accounts use the fixed, hashed development-only password `123456`, generated names from `@medqueue/utils`, and local generated initials-avatar URLs; the seed runner never logs the password. Every seeded user has a readable, unique `<role>.<generated-full-name>.<sequence>@medueue.dev` address. Appointment seeders recognize both this format and the legacy internal seed domain so existing local fixtures remain usable. The demo directory skips entirely when `NODE_ENV=production` and is intended only for a local development database. Rerunning `db:seed` skips the demo directory after the marker exists; it does not overwrite existing rows. If a seed stage fails, the runner traverses nested database causes and emits that stage's name plus safe error code, constraint, and column metadata when available; it does not expose values, SQL, or connection details.

Demo appointment references use the `APPT` prefix plus a six-digit sequence, fitting the database's 10-character `reference_code` limit.

The seed runner logs a safe start/completed state and elapsed time for every stage. Its terminal output is uniform: green marks successful creation or completion, orange marks starts and idempotent skips, and red marks sanitized failures. Individual idempotent seeders also report when they skip existing data; no credentials, tokens, SQL, or raw database errors are logged.

Doctor schedule creation allocates the required manually assigned schedule ID inside a transaction protected by a PostgreSQL advisory lock before inserting the row.

`DELETE /api/admin/schedules/:scheduleId` removes a schedule only when the caller is authorized for the supplied facility and the row belongs to that facility.

The optional schedule doctor filter is normalized to SQL `NULL` when All Doctors is selected, preserving the unfiltered facility query.

Schedule responses resolve doctor names through the linked user/person profile, which is the authoritative name source for seeded and provisioned doctors. The administrator and role overview statistics both use one authorized-facility query. `stats.appointments` counts all non-deleted appointment records at that facility on the Philippine local date, including retained cancellations. Gender and age-band counters use that same appointment set and the linked patient's person record. Metrics do not filter by the signed-in doctor or appointment status; doctor appointment previews and schedules remain doctor-scoped. This changes no response shape or database schema.

The same overview response returns today's appointment cards with fallback doctor names from the linked person profile, patient contact fields, and the doctor's specialization so the operations dashboard can display complete, privacy-appropriate context. Facility doctor directory responses remain scoped to the selected facility while also returning every active facility assigned to each listed doctor, allowing clients to represent multi-facility doctors without broadening access. Patient details are exposed only through the facility-scoped `GET /api/dashboard/admin/patients/:patientUserId?facilityId=...` endpoint for root, administrators, and doctors. The response is privacy-minimized to identity and facility appointment summary; sensitive profile fields are not returned.

## Root detail and self-profile endpoints

All /api/root endpoints require root authorization and derive no active-facility context:

- GET /root/appointment-filters returns network facilities and doctors, including historical/inactive options.
- GET /root/facility-types accepts page, pageSize, and search, and returns root-visible facility types with descriptions and facility usage counts; POST /root/facility-types creates a normalized name between 2 and 255 characters and an optional trimmed description of up to 255 characters. Both routes require root authorization and never accept facility context.
- GET /root/appointments accepts combined status, facilityId, doctorId, search, page, and pageSize filters before pagination.
- GET /root/appointments/:id returns appointment and patient identity; GET /root/appointments/:id/sensitive explicitly returns personal contact/demographic fields, complaint, cancellation reason, diagnosis, and prescription.
- POST /root/appointments/:id/cancel accepts an optional reason for pending appointments and requires one for confirmed appointments. Reasons are trimmed and limited to 500 characters; other states return 409. The atomic update retains the appointment.
- GET /root/patients/:id returns patient identity, four all-time status counts, and one latest appointment with its clinical outcome. It deliberately has no appointment-history search. GET /root/patients/:id/sensitive returns an allowlist of personal fields. Unknown/deleted records return 404; patient endpoints require a patient-role record.
- GET/PUT /admin/profile/mine allow root/admin/doctor/nurse/staff to read/update their own linked person record. Existing GET/PUT /profile/mine remain patient-only. IDs in bodies or query strings cannot select a different account.

No schema migration is needed. Deploy API and web changes together. API no-emit typecheck passes; the standard build retains the known TS5096 limitation. API tests live in `tests/unit` and `tests/integration`. Run the opt-in development database regression with MEDQUEUE_DB_TESTS=1 and `pnpm --filter @medqueue/api test:integration` from the repository root. It checks access, filters, disclosure, the single latest appointment, and cancellation within a rolled-back transaction; never enable it against production.

# Template and file-management operations

Apply the current Drizzle migration before enabling the feature, then run `pnpm --filter @medqueue/api db:seed` to restore the split facility and root template catalogs and reconcile any missing facility assignments. The migration trigger and root facility-creation transaction provision facility templates for every new facility. `GET/PUT /api/admin/templates` requires an authorized facility ID; root template routes are database-wide under `/api/root/templates` and never accept facility context.

Set `UPLOAD_POLICY_PATH` to a writable persistent JSON file in production. Without the policy path, the API uses safe defaults but root policy changes cannot persist across restarts. Non-template managed files are stored under `src/public/uploads/files`; template assets are stored under `src/public/uploads/templates`. Default policy includes PDF, Word, OpenDocument text, RTF, Excel and OpenDocument spreadsheets, PowerPoint and OpenDocument presentations, CSV/TSV, TIFF scans, DICOM, XML clinical documents, and HL7 v2 messages. Uploads retain an atomic rename when temporary and persistent storage share a volume; across volumes, the API safely copies the validated temporary file and removes it only after the copy succeeds. Managed-file downloads require the owner, root, or an explicit recipient grant and use `Cache-Control: private, no-store`; do not upload patient records or generated reports.

Operational `GET /api/files` lists files owned by the signed-in user. `GET /api/files?shared=true` is limited to files they shared with at least one recipient or files explicitly shared to them, and marks the share direction for the client. `DELETE /api/files/:id` and `DELETE /api/files` are soft deletes: they set `deleted_at` and hide the file from every non-root list and download route. Root may inspect only deleted files through `GET /api/root/files?all=true&deleted=true`, restore a record with `POST /api/root/files/:id/restore`, download it for review through `GET /api/root/files/:id/download`, or permanently remove its metadata and stored content through `DELETE /api/root/files/:id/hard`. The root portal requires a confirmation dialog for every soft delete, restore, deleted-file download, and permanent deletion.

Useful checks:

```powershell
pnpm --filter @medqueue/api build
pnpm --filter @medqueue/api db:migrate
pnpm --filter @medqueue/api db:seed
```

## Database index maintenance

Migration `20260928173953_open_stature` adds partial indexes for active appointment queues, patient and doctor histories, and expiry candidates, plus lookup indexes for schedules, active assignments, roles, and managed files. It also makes one vital-sign record per appointment and one user per email/person explicit database invariants. Apply it with `pnpm --filter @medqueue/api db:migrate` in a controlled deployment. Review `EXPLAIN (ANALYZE, BUFFERS)` for representative portal queries and PostgreSQL index statistics before removing or replacing an index; do not remove an index solely because a short-lived local statistics window reports no scans.

## Remember-token column correction

Apply the remember-token rename migration before deploying the matching API schema. It changes the persisted `users` column from the legacy `remeber_token` spelling to `remember_token` without discarding stored values; Drizzle code must use `users.rememberToken`. The current JWT login response and web sign-in form do not expose a remember-me field, so no browser API contract changes are required.

Guest Find Care allows an empty search to browse facilities and their associated doctors using the public directory. The shared search switches to Facilities for an empty guest submission, including whitespace-only input. Typed searches retain the selected category and require at least three characters. Public results retain the existing privacy-safe fields and 50-result limit; patient searches retain their selected-category browsing behavior. Both directory searches include active facilities without active clinicians, with empty doctor and specialization fields.

## Legacy login schema repair

When an older database lacks the current users authentication columns, back it up and review `scripts/repairs/legacy-auth-columns.sql` before executing it against that database. The transaction adds only missing columns using current schema defaults, preserves existing records and the legacy misspelled token column, and can be rerun. It does not reconcile older migration history: do not mark the initial migration applied without a full schema comparison. This repair addresses login compatibility only, not every possible legacy schema difference.

## Same-facility referrals

Doctors use Referrals in the facility portal; patients use Referrals in their portal. A referring doctor must currently own a confirmed/ongoing appointment and both doctors must have active assignments in the same active facility. The receiving doctor can review the selected disclosure before patient approval. The disclosure contains existing patient identity/contact data and current vitals, an entered history summary, medications, symptoms/reason, optional previous facility vitals, and up to 10 private managed documents. Blood-work and imaging reports are documents, not new structured lab fields. Historical vital selection is limited to ten recent records.

The original appointment remains with the sender until both named participants accept. Acceptance transfers the existing appointment, preserves its date/time and facility, and adds a referral tag; it does not create a new appointment. Overlapping visits and another ongoing consultation block takeover. Before changing the attendee, saved working notes are preserved with the outgoing doctor in an immutable referral archive and the working outcome is reset for the receiving doctor. The sender can view the selected disclosure/archive but cannot continue writing the transferred consultation. Existing completed appointments are not rewritten. Source appointment changes invalidate acceptance. Either participant can decline; the sender can cancel a pending referral. Declined/cancelled referrals revoke the receiver's referral detail and document access.

The API exposes GET /api/referrals/options (doctor), GET/POST /api/referrals, GET /api/referrals/:id, POST /api/referrals/:id/respond, and GET /api/referrals/:referralId/files/:id. Lists are limited to the latest 100 participant records; doctor/visit choices are limited to 500/100. Identity and clinical data are not put in notification text. Patient IDs are internal account identifiers, not government IDs. The stored person.gender field supplies the existing sex/gender value; this feature does not introduce another demographic field. Both acceptance timestamps, creation, viewing, document download, cancellation/decline and takeover actions are recorded. This same-facility workflow does not grant blanket record access; cross-facility behavior is described below.

Deployment requires migration 20261030120000_same_facility_referrals (four new tables, no dropped existing tables/columns). Back up the database before deployment and apply through pnpm api:db:migrate when its migration history is aligned. On a legacy database with known baseline-history conflicts, review/apply this additive SQL in a transaction without falsifying the old history; its IF NOT EXISTS clauses allow later migration replay. Do not reset or seed existing clinical data to deploy this feature. API and web must be deployed with the migration. The migration does not change patient records; clinical handoff changes occur only when users approve a referral.

Referral PostgreSQL tests run with REFERRAL_TEST_DATABASE_URL configured using synthetic session-local temporary tables; fixture transactions are rolled back. Run pnpm --filter @medqueue/api exec vitest run tests/integration/referrals.test.ts. No credentials or patient data should be committed.

Referral attachment eligibility normalizes stored Windows and POSIX separators for the managed-files bucket check. It does not rename files or relax uploader ownership, private-access, deleted-file, or template-asset restrictions.

For accepted handoffs, doctor appointment lists and live appointment details are restricted to the current responsible doctor. Administrators and other existing operational roles retain their facility-scoped access. The original doctor's participant-only referral disclosure and archived outgoing notes remain available as history. Appointment details derive the receiving doctor's referral confirmation from the latest completed handoff; the original confirmed_by_id is preserved.
The same transferred-visit restriction applies to doctor consultation histories, sensitive outcome retrieval and care-record exports, so an old link or patient timeline cannot expose the receiving doctor's later notes to the original doctor. Existing facility authorization remains required in addition to the referral-specific filter.

## Cross-facility referrals

When integrating referrals with clinical encryption, preserve both the referral access filters and `decryptClinicalResult` on appointment, consultation, and report reads. Participant-only referral detail decodes encrypted clinical fields inside snapshots and archived outcomes without rewriting the stored archive. Same-facility handoffs encrypt the empty working diagnosis/prescription with their original column contexts. Keep the clinical encryption key configuration available to the API; malformed encrypted referral content fails closed. The heavy-load fixture status type includes Referred but does not generate vitals for it.

Doctors can select an active receiving facility and a doctor assigned there. The selected clinical disclosure and private attachments remain available only to the named participants; the receiving doctor may review before patient approval. Both acceptances close the original confirmed/ongoing visit as Referred without changing its facility, original doctor, or saved outcome. The source remains historical; it is not moved to the receiving facility.

After both acceptances, the patient uses Book receiving facility to request a separate appointment through the existing schedule/availability workflow. The destination doctor and facility are fixed for this referral, including rescheduling. Booking links the new visit atomically and cannot be repeated for the same referral. Referral acceptance does not confirm the new appointment. Same-facility takeover continues to work as documented above.

Apply migration 20261030180000_cross_facility_referrals before deploying the API/web. It adds the Referred appointment status, destination facility and appointment references, and indexes; existing referrals are backfilled to their source facility. No reset or reseed is required. See [ADR 0131](../../docs/adr/0131-cross-facility-referrals.md).

## Ongoing weekly doctor duty

Add Calendar Slot supports either a single session or Repeat weekly until stopped. Select the first duty date, weekdays (Sunday=0), and one or more non-overlapping time blocks, with capacity per block. Any valid minute from 00:00 through 23:59 is accepted; the end must be later than the start on the same date. The old 7am/3pm form limits are removed.

Weekly presets persist without an end date. Calendar, dashboard, root schedule, availability, and booking reads publish ordinary doctor_schedules rows for the next 366 days and extend through later requested dates. The existing booking flow consumes those rows. A generated-through watermark prevents duplicate publication and prevents removed individual occurrences from returning. Existing dated sessions take precedence during later publication; initial overlapping sessions or ongoing weekly presets for the same doctor, including at other facilities, reject creation.

Remove an individual unbooked occurrence for an off day/event. Stop weekly preset removes future unbooked sessions and prevents further publication, preserving today's sessions, booked visits, and past records. To change the regular pattern, stop the preset and add its replacement from the desired date; overlapping retained bookings must be handled before publishing conflicting availability. Booking and removal serialize and recheck availability in the transaction. API access remains facility-scoped for authorized administrators/staff; root reads remain database-wide.

Apply the weekly scheduling and nurse pairing migrations before starting the updated API/web. They add doctor_schedule_presets, a nullable preset_id on doctor_schedules, and optional nurse pairing on presets. The selected nurse applies to all submitted time blocks and their weekly occurrences. Existing schedules and clinical data are preserved. No reset or reseed is required. The API extends POST /api/admin/schedules with weekly, weekdays and blocks, adds GET /api/admin/schedule-presets and DELETE /api/admin/schedule-presets/:presetId, and accepts through on GET /api/admin/schedules.

Single-date schedules also support multiple time blocks through Add time block. All sessions are saved together with the same doctor, facility, date and capacity per block; a conflict rejects the whole batch. The schedule capacity hint sits below its full-width input to prevent overlap in narrow dialogs.

Doctors can open My Schedule at /admin/schedules to view only their own admin-assigned sessions at the active facility. The shared calendar and session details are read-only for doctors; directory/preset management controls and requests are omitted. GET /api/admin/schedules allows the doctor role but enforces the authenticated doctor user in its query alongside active facility authorization, regardless of the requested doctor filter. All scheduling mutation endpoints retain their existing admin/staff/root role restrictions. Appointment duration and admin booking behavior are unchanged.

## Calculated appointment times, overtime and relocation consent

New calendar blocks can calculate by duration (default) or patient capacity. Every block has its own positive whole-minute value and live preview. Duration mode produces floor(block minutes / duration) appointments; capacity mode derives floor(block minutes / capacity), keeping the requested count and leaving the remaining minutes unallocated. Patients select a date and an individual available time. Appointment duration is stored on each new visit; pending/confirmed/ongoing/completed reservations occupy capacity, while cancelled/referred visits release it. Booking, pending edits, staff creation, cancellation, referral handoffs and relocation completion share the scheduling lock and recheck current availability.

Bookable dates are bounded to the rolling published year (next 366 days in the Philippine calendar); availability requests cover at most 366 days and can filter by doctor. The patient form loads one date at a time rather than publishing decades of preset occurrences. Slot keys distinguish times within one duty block. An owned pending appointment can be excluded from availability for editing; the API verifies ownership/facility first. Existing legacy booked blocks retain their original queue arrangement.

Doctors can save the latest timing category and encrypted reason through `PUT /api/doctor/appointments/:appointmentId/timing-reason`. It requires an assigned facility and the appointed doctor for a confirmed visit today or the attending doctor for an ongoing visit. Apply migration `20261113120000_consultation_timing_reasons` before deploying. Assigned facility admins and staff can send an in-app delay notice for a confirmed visit scheduled today through `POST /api/admin/appointments/:appointmentId/notify-delay`. The optional `estimatedMinutes` is a whole number from 1 to 1440. The booking remains confirmed at its scheduled time. Planned minutes do not impose a consultation cutoff. Actual start/completion timestamps are recorded on explicit transitions. Ongoing consultations remain accessible after midnight, and doctors cannot start another consultation while one remains ongoing. Doctor daily cards and facility visit details show elapsed time/overtime without automatically moving later visits or ending treatment. Old ongoing visits without a reliable start timestamp are not backfilled with guessed times.

Appointment Changes is available in the patient and facility portals. Patients, assigned doctors, and active facility administrators/staff can propose another available time for an upcoming or cancelled visit. The target remains at the same facility with its current treating doctor; use the existing referral workflow for doctor/facility changes. The proposer’s own patient/doctor acceptance is recorded; an administrator cannot accept for either participant. Both patient and receiving doctor must accept before the system atomically creates a replacement confirmed visit and cancels the original if still active. Notes/outcomes/history on the original remain intact. Declining/cancelling a proposal leaves the original unchanged. Proposed times are not held; final acceptance rechecks capacity and fails safely if taken.

Explicit cancellation revokes outstanding relocation proposals and sends privacy-safe patient/doctor notifications. Starting consultation or completing a referral also cancels stale relocation proposals. Cancelled visits require fresh two-party consent to rebook. Referral attribution follows accepted relocation chains, and replacement clinical records retain current-doctor access restrictions. The original referral approval and appointment confirmation remain distinct. Notification/outbox writes can join the consent transaction, preventing a notification failure from leaving a partially reported successful move.

Apply migration 20261101140000_appointment_slots_and_relocations before API/web deployment. It adds appointment minutes to duty blocks, actual consultation timestamps, and appointment_relocations with one pending proposal per source visit. It converts only future unreserved legacy blocks using their configured capacity and enriches active presets for future publication; already reserved blocks, patient appointment times, clinical notes and histories are preserved. No reset/reseed is required. Each offered time is reserved by the first overlapping pending or confirmed visit, including a legacy block start. GET/POST /api/appointment-changes, GET /api/appointment-changes/options and POST /api/appointment-changes/:id/respond enforce patient ownership, named doctor identity, active facility assignments and explicit participant consent. Root/nurse roles are not added to this facility workflow.

Availability clients request slotView=individual to receive distinct slotKey values for patient times within a block. Calls without that flag retain block-start choices and stable numeric schedule IDs, so older cached clients cannot confuse multiple appointment times sharing one duty block. Appointment detail links can prioritize an authorized source visit in the relocation picker without expanding its ownership/facility scope.

Pending clinical referrals must be resolved before a time-change proposal can be created or accepted. Accepted referrals keep their attribution through relocation. Explicit cancellation closes any pending source referral, records the cancelling actor in its referral events, and notifies the receiving doctor; it never silently transfers clinical responsibility. The relocation screen exposes this workflow state without including clinical referral details.

## Private facility requests

`GET /api/facility-requests?facilityId=<id>&page=1` lists 20 requests with `data.items` and `data.hasMore`. `GET /api/facility-requests/:id?facilityId=<id>` loads a private conversation. Active doctors, nurses, and staff submit `POST /api/facility-requests` with `facilityId`, `category` (`leave`, `off_day`, `schedule_conflict`, `update`, `other`), `subject` (1–120 characters), `message` (1–2,000 characters), and optional paired `startsOn`/`endsOn` dates. Senders see only their own concerns; active facility admins see their team's requests. Root and patient accounts are excluded.

`POST /api/facility-requests/:id/replies` accepts `facilityId` and `message`; only admins may add `status` (`open`, `in_review`, `resolved`, `declined`). Every reply retains the actor and resulting status. Closed requests accept admin replies/reopening only. Generic user-targeted notifications are saved atomically, never broadcast to the whole facility. A request without an active admin recipient returns 409. No schedule or appointment changes occur from request decisions.

The list accepts optional `status` (including `active` for open and in-review requests) and `category` filters before pagination. Senders receive a short latest-admin-reply preview for their own requests. Admin conversation details can include an actively assigned requester’s doctor ID for the calendar shortcut. The notification inbox includes the facility ID for facility-request notifications so the portal can open the request under the correct facility context.

Apply migration `20261101160000_facility_requests` before using these endpoints. It only adds request/reply tables and indexes. See [ADR 0134](../../docs/adr/0134-private-facility-requests.md) for privacy and rollout details. Focused tests: `pnpm --filter @medqueue/api exec vitest run tests/integration/facility-requests.test.ts`; set `REFERRAL_TEST_DATABASE_URL` to enable the temporary-table, rollback-only database cases.

## Scheduling and handoff consistency

Patient pending edits and staff booking accept calculated appointment times inside duty blocks. Administrator pending edits now revalidate available duty, doctor/patient conflicts, planned duration, and the booking horizon under the shared scheduling lock. Same-facility handoffs respect pending reservations and midnight overlaps. Queue-in enforces the current-doctor policy for referral destination and relocated visits. Existing shared-facility queueing for ordinary visits and dual approval for confirmed relocations remain unchanged.

See [ADR 0135](../../docs/adr/0135-consistent-scheduling-and-handoff-guards.md). No migration or patient-data backfill is required. The actual-controller regression suite is `tests/integration/appointment-controller-scheduling.test.ts`; it uses temporary tables and rollback with `REFERRAL_TEST_DATABASE_URL`, alongside the existing referral and relocation suites.

### Single-occurrence schedule closures

Facility-authorized managers can preview affected visit references through `GET /api/admin/schedules/:scheduleId/affected-appointments` and close the block to new bookings through `POST /api/admin/schedules/:scheduleId/close`. Existing visits keep their status and history. A manager can propose replacement times through Appointment Changes, where the patient and doctor must both accept. Apply migration `20261109130000_close_doctor_schedule_occurrences` before deploying.

`POST /api/admin/schedules/:scheduleId/reopen` takes the same `facilityId` as close and restores available times in one occurrence. Reopening returns a conflict if the block has ended, its doctor assignment or weekly preset is inactive, or another open block overlaps. Existing reservations still occupy their booked times.

The heavy-load seed verifies the configured clinical key before any write. The generated fixture commits in one transaction and records its marker after all fixtures have been inserted. A legacy marker with no heavy-load appointments is reported as an incomplete run. Use a separate disposable database for a fresh seed.

## Previously visited facilities

`GET /api/directory/facilities/visited` is patient-only. It returns up to five facility IDs and names, ordered by the date of the signed-in patient’s latest completed visit per facility. Deleted visits and facilities outside the existing booking directory are excluded. The response is private and uses `Cache-Control: no-store`.
`GET /api/appointments/mine?view=upcoming` returns up to four of the signed-in patient's earliest upcoming appointments per status (pending and confirmed), using the Philippine clock. Each summary contains scheduling fields, facility name, and appointment identifiers. Patient appointment details include facility location and booking identifiers, and appointment-change records expose the linked replacement's reference within the existing authorization scope.

## Doctor intake visibility

`GET /api/doctor/appointments/today` reports whether intake vitals have been recorded. `GET /api/doctor/appointments/:appointmentId/consultation` includes the latest recorded vitals for the authorized attending doctor.

### Staff-assisted walk-ins

The daily appointment and Clinical Intake queue endpoints return scheduled dates as `YYYY-MM-DD` calendar strings so search and display use the stored Philippine date. The doctor and facility daily queues return `isWalkIn` for the appointment card label.

`POST /api/admin/appointments` accepts `walkIn: true` for a remaining slot on the current Philippine date. Provide a facility patient ID, an exact active patient account email and birth date in `walkInPatient`, or a new desk-only profile with first name, last name, and birth date in `walkInPatient`. The API checks facility access, reserves the slot, and saves any new profile and the notification in one transaction. The response includes the visit reference and facility name. Apply migration `20261113130000_walk_in_appointments` before deploying. See [the walk-in ADR](../../docs/adr/0146-staff-assisted-walk-ins.md).

Duty-only schedules use booking mode `duty` and have zero patient capacity. They remain visible on the calendar and are excluded from availability and reservations. Capacity-only schedules with multiple slots derive their appointment duration from the time range and capacity. The facility confirmation endpoint accepts optional `visitInstructions` of up to 1,000 characters and stores them as encrypted appointment notes.

Apply migration `20261115160000_duty_only_schedule_presets` before using recurring duty-only schedules. It permits zero capacity for weekly presets and preserves existing schedules and appointments.

Migration `20261115150000_repair_appointment_identity` advances a stale appointment ID sequence past existing appointments. Run it through the normal database migration command after backups and during deployment maintenance. It preserves appointment IDs and leaves an ahead-of-table sequence untouched. See [the appointment identity repair ADR](../../docs/adr/0147-repair-appointment-identity.md).

# Schedule patient preview

The facility-authorized `GET /api/admin/schedules/:scheduleId/affected-appointments` response includes `patientName` alongside `id`, `reference`, `time`, and `status`. Doctor requests remain restricted to their own schedule blocks. No migration is required. See `docs/adr/0150-schedule-patient-preview.md`.

# Preserving bookings when stopping duty

Weekly duty preset responses include `bookedVisits`, the count of pending, confirmed, and ongoing visits from today onward. Stopping a preset retains booked future sessions and closes their remaining availability inside the existing schedule transaction. The individual session workflow uses the authorized close endpoint when bookings exist; deletion retains its existing booked-session guard. No migration is required. See ADR 0152.

# Adjusting recurring duty

`PATCH /api/admin/schedule-presets/:presetId` accepts the schedule creation payload with `weekly: true` and `scheduledDate` as the effective date. Root, facility administrators, and staff require the same active facility authorization as schedule creation. The doctor must match the active preset, and the effective date must be after today in Philippine time. Validation of blocks, capacity, and nurse assignment is shared with creation.

Replacement runs under the existing schedule advisory lock and transaction. The old preset stops, unbooked sessions from the effective date are removed, and booked sessions are retained and closed to new bookings. A new active preset is published with the existing conflict checks. Failure rolls back the entire replacement. No migration is required. See ADR 0153.

# Arrival and care progress

Apply `20261122090000_appointment_arrival` before activating this API version. It adds nullable arrival time and recorder fields without changing existing bookings. Back up first; use `pnpm api:db:migrate`. Do not reset or seed existing data.

`POST /api/admin/appointments/:appointmentId/arrival` accepts `facilityId` and permits active assigned administrators, nurses, and staff to record arrival for today's confirmed visit. It preserves the first arrival timestamp/recorder, leaves booking status unchanged, and rejects unavailable visits with 409. Arrival and intake updates invalidate facility queues transactionally. Existing request auditing records arrival and weekly preset changes without clinical text.

Dashboard readiness counts require arrival plus existing intake records; they do not infer physical attendance from confirmation. Appointment details expose stored milestone timestamps to the same authorized viewers as before. See [ADR 0154](../../docs/adr/0154-care-flow-progress.md).

## Privacy and transient retention

API request URLs and free-text audit subjects/reasons are not logged. The expiry worker logs aggregate counts only. Startup and hourly cleanup remove expired realtime events and clear expired refresh-token hashes in batches of 5,000 each, even when realtime subscriptions are disabled. `REALTIME_RETENTION_HOURS` defaults to 24, is bounded to 1–168 hours, and does not rewrite existing expiry dates. Clinical records, attachments, audit history, and backups need an operator-approved retention schedule; they are not automatically purged. See [ADR 0155](../../docs/adr/0155-privacy-notice-and-operational-retention.md) for release requirements and historical log review.

## Decimal temperature readings

Appointment vitals accept finite decimal temperatures, such as 36.7°C. Apply `20261124090000_decimal_vitals_temperature` before deployment; existing readings are preserved. See [ADR 0156](../../docs/adr/0156-decimal-vitals-temperature.md).

When the root account is absent, set `ROOT_SEED_PASSWORD` to a unique password of at least 12 characters in the API environment before running a baseline or development seed. Existing root credentials require a separate password rotation.

Consultation start and completion use the doctor routes and require the treating doctor. Nurse detail vitals are scoped to the recording user and facility. The root calendar requests a month, including the surrounding visible calendar days. Patient history supports paged summaries, and referral visit search filters eligible visits before applying its result limit.
The API router mounts weekly duty edits as PATCH and publishes their JSON request body in OpenAPI.

Root account profile edits preserve the stored birth date when the field is blank or omitted. A supplied date must be a valid YYYY-MM-DD calendar date.

The authenticated reference endpoints under /api/resources list countries and specializations. User creation uses an explicit root-only route. Other portal records use the role-scoped workflows.

## Run 3 behavior notes (2026-12-05)

- Doctors confirm or cancel only visits they handle; admin, staff and root remain facility-wide (ADR 0165).
- Template and announcement HTML is rebuilt from an allowlist by `services/HtmlSanitizer.ts` on save (ADR 0164). Announcement images are limited to `/api/announcement-assets/`; template images to `/api/template-assets/` on this deployment.
- Resetting another account's password (`POST /api/root/:kind/:id/password` or `PUT /api/root/:kind/:id/profile` with `newPassword`) requires the root's own `currentPassword`.
- A missing request body is treated as `{}` by `requireObjectBody` (ADR 0161). The API refuses to start unless `CAPTCHA_SECRET` or `JWT_SECRET` is set (ADR 0159).
- Starting a consultation cancels the visit's pending relocation and notifies the patient (`appointment.relocation-closed`).
- Visit details and queues show the patient's previously recorded allergies as display-only `previousAllergies`; they are never copied into the new record.
- Weekly duty create and adjust report skipped dates; new bookings retry on a reference-code collision (ADR 0166).
- Live updates: SSE ids are sequence numbers and each user keeps at most five streams (ADR 0160).
- Migrations for this release, in order: `20261205120000`, `130000`, `140000`, `150000`, `160000`; each is safe to replay. Apply them, then deploy the API and web.
