# MedQueue Flow

MedQueue Flow is a healthcare appointment and queue-management platform for connected care networks. Patients can find care and manage appointments, while authorized facility teams coordinate schedules, clinical intake, appointments, records, reports, and files.

Built as a team project by four developers. This public copy contains the current code (version 1.4.0); the full commit history stays in the team's private repository.

**Stack:** React 19, TypeScript, Vite, and Tailwind on the web; Express 5, Drizzle ORM, and PostgreSQL on the API; pnpm workspaces with a shared utilities package.

**Highlights**

- Public, patient, facility (administrator, doctor, nurse, staff), and root portals, with authorization enforced by the API and facility-scoped access for clinical teams.
- An enforced appointment lifecycle with lock-serialized booking, calculated patient times, walk-ins, arrival and intake tracking, and two-party consent for rescheduling and referrals.
- AES-256-GCM encryption of clinical narratives with external keys, rotation support, and a resumable backfill.
- Privacy-minimized realtime updates through a PostgreSQL outbox and server-sent events.
- Automated deployment with backups, migrations, and PM2 supervision behind Cloudflare Tunnel.

## Product scope

- Public users can browse and search active network facilities by name, address, or specialization; refine results by type, specialization, and city or municipality with province; open privacy-safe facility profiles at `/our-network/facility/:facilityId`; discover clinicians; register, sign in, and contact the service.
- Authenticated patients and root users see a prominent **My Portal** navigation link after Contact Us. Assigned facility users also see it; facility users without an active assignment do not, avoiding a link to a workspace they cannot yet enter. The link opens `/patient` for patients, `/admin` for facility users, and `/root` for root users.
- Patients start from Find Care, can browse a city-prioritized facility network, use Near Me to focus on their saved city when it is in the active directory, open facility profiles at `/patient/our-network/facility/:facilityId`, request and track appointments, manage their profile, review completed outcomes, and download files explicitly shared with them.
- Facility administrators, doctors, nurses, and staff work only within an active authorized facility. Their tools cover appointments, schedules, directories, clinical intake, records, reports, templates, and managed files as permitted by role. A doctor schedule can optionally identify an active, facility-assigned nurse as its supporting care-team member; this does not change appointment ownership or authorization. Vital-sign records retain the authenticated intake recorder for authorized appointment details; historical records without reliable attribution remain unassigned. A facility-scoped account without an active assignment is redirected to `/admin/pending-account-setup` until an administrator completes its facility setup.
- Root users have database-wide administrative and reporting access under the separate root portal. They manage organizations before registering facilities, including a structured organization contact address (province, municipality or city, barangay, and two address lines); root workflows never use an active-facility context. The root Users directory can provision and filter accounts by supported role, with complete person data; doctor accounts require a specialization and remain unassigned until a facility assignment is explicitly created. Root users can also review, add, and remove active facility assignments from a non-root, non-patient user’s Edit User account modal. Root account tables use readable role casing and omit the redundant Is Active column because their Active and Inactive tabs already establish account state. Retired Staff and Clinician rows omit facility counts but remain editable so root can correct retained audit records before restoring access. Every root account editor and retirement action, including Staff, resolves its directory kind through an explicit role mapping so the selected account can load, update, or retire safely.

Authorization is enforced by the API; client-side route guards improve navigation but are not a security boundary.

The web portal verifies API availability through the public, non-cacheable `GET /api/health` liveness endpoint. The API server only accepts `/api` requests; its root and every other non-API path end with an empty 404 response, exposing no service landing page, configuration, or operational details.

Doctors can refer a current confirmed or ongoing appointment to another active doctor at the same facility. The named receiving doctor can review the selected clinical disclosure before patient approval; both doctor and patient must accept before the existing appointment changes responsibility. Private documents and preserved outgoing notes remain participant-scoped. See [ADR 0130](docs/adr/0130-same-facility-referrals.md). Cross-facility referrals preserve the source visit as Referred after both approvals and let the patient book separately at the selected destination. See [ADR 0131](docs/adr/0131-cross-facility-referrals.md).

Facility teams can use **Tools → Facility Requests** to discuss leave, off days, scheduling conflicts, and updates privately with their facility administrators. Administrators reply and track request status; schedule and appointment changes remain separate explicit workflows. See [ADR 0134](docs/adr/0134-private-facility-requests.md).

Facility schedule management supports ongoing weekly doctor duty presets, split shifts, individual off-day exceptions, and unrestricted valid clock times. Facility managers can close or reopen an individual time block from **Schedules**, while existing appointments remain booked. See the [scheduling guide](apps/web/README.md#close-a-single-calendar-occurrence) and [ADR 0132](docs/adr/0132-weekly-doctor-duty.md).

Appointment scheduling supports calculated individual patient times within duty blocks, flexible consultation overtime, and patient/doctor consent for moving an upcoming or cancelled visit. Existing booked visits are preserved. See [ADR 0133](docs/adr/0133-calculated-appointments-and-relocations.md).

## Architecture

```text
apps/
  api/                 Express 5 API, Drizzle ORM, PostgreSQL, JWT authentication
  web/                 React 19 and Vite portal application
packages/
  utils/               Shared browser- and server-safe TypeScript utilities
docs/
  adr/                 Architecture decisions and durable product constraints
```

PostgreSQL owns the `updated_at` audit invariant: every application table that has that column receives its current database timestamp on insert and update. The API migration installs this behavior as a database trigger, so it applies equally to controllers, workers, seeds, and parameterized SQL.

| Workspace         | Purpose                                                                      | Documentation                                |
| ----------------- | ---------------------------------------------------------------------------- | -------------------------------------------- |
| `@medqueue/web`   | Public, patient, facility, and root React portals.                           | [Web README](apps/web/README.md)             |
| `@medqueue/api`   | Express API, persistence, authentication, migrations, and background worker. | [API README](apps/api/README.md)             |
| `@medqueue/utils` | Shared types and environment-appropriate helpers.                            | [Utilities README](packages/utils/README.md) |

## Requirements

- Node.js 22 or newer
- pnpm 12 or newer
- PostgreSQL for API-backed development

Use pnpm for all workspace commands.

## Setup and environment alignment

The API requires a persistent clinical encryption key. After copying `apps/api/.env.example` to `apps/api/.env`, run `pnpm --filter @medqueue/api crypto:keygen` once to create the ignored repository-root `secrets/crypto.txt`. The environment points to this file through `DATA_ENCRYPTION_KEY_FILE="../../secrets/crypto.txt"`, resolved from the API working directory. Existing keys are never overwritten. Keep an access-restricted recovery copy outside the deployment; losing all copies makes encrypted records unrecoverable.

Clinical narratives are encrypted in the API using AES-256-GCM before database storage. Existing records require the separate, resumable backfill: `pnpm --filter @medqueue/api crypto:migrate` checks without changing data; write mode requires `--apply --maintenance-confirmed --backup-confirmed` after stopping writers and verifying protected database/key recovery. The tool validates all envelopes before writes, commits bounded batches, and verifies completion. Restart only the updated API and worker together. See the [full encryption and production backfill guide](docs/crypto-documentation.md) and [API operations](apps/api/README.md#clinical-encryption). No SQL schema migration is needed for these existing text columns.

1. Install dependencies.

    ```powershell
    pnpm install
    ```

2. Create local environment files. Do not commit them.

    ```powershell
    Copy-Item apps/api/.env.example apps/api/.env
    Copy-Item apps/web/.env.example apps/web/.env
    ```

3. Set `DATABASE_URL`, `JWT_SECRET`, and `CAPTCHA_SECRET` in `apps/api/.env`. Use unique secrets of at least 32 characters. Configure optional email delivery with `RESEND_API_KEY`, `EMAIL_FROM`, `SUPPORT_EMAIL`, and `PUBLIC_APP_URL` only when needed. The Resend sender domain must be verified; unavailable or rejected delivery is returned to portal users as a retryable `503`, not an internal-server error.

4. Keep the API origin and browser API URL aligned.

    ```env
    # apps/api/.env
    PORT=3711
    CORS_ORIGIN=http://localhost:3710

    # apps/web/.env
    VITE_API_URL=http://localhost:3711/api
    ```

5. Apply migrations and, if needed, seed a disposable local database. Set `ROOT_SEED_PASSWORD` to a unique password of at least 12 characters before seeding a database that lacks the root account. Set `DEMO_SEED_PASSWORD` to at least 12 characters before creating development or load-test accounts.

    ```powershell
    pnpm api:db:migrate
    pnpm api:db:seed
    ```

6. Start both applications.

    ```powershell
    pnpm dev
    ```

    The web application runs at [http://localhost:3710](http://localhost:3710) by default.

The `pnpm api:demo` command truncates, migrates, and seeds the database. Use it only for an approved disposable local database; never use it with production, backups, or real patient data.

## Common commands

| Command                               | Purpose                                                                                            |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm dev`                            | Start the API, web application, and appointment-expiry worker.                                     |
| `pnpm dev:api`                        | Start only the API.                                                                                |
| `pnpm dev:web`                        | Start only the web application.                                                                    |
| `pnpm api:db:migrate`                 | Apply database migrations.                                                                         |
| `pnpm api:db:seed`                    | Seed local development data.                                                                       |
| `pnpm api:db:seed:heavy-load`         | Create a disposable large synthetic dataset for pagination and load testing.                       |
| `pnpm api:db:seed:production`         | Seed the production baseline from a successful API production build.                               |
| `pnpm api:db:truncate`                | Destroy a disposable local database.                                                               |
| `pnpm api:demo`                       | Truncate, migrate, and seed a disposable local database.                                           |
| `pnpm test`                           | Run the web and API test suites.                                                                   |
| `pnpm --filter @medqueue/web build`   | Build the web workspace.                                                                           |
| `pnpm --filter @medqueue/api build`   | Build the API workspace.                                                                           |
| `pnpm --filter @medqueue/utils build` | Build shared utilities.                                                                            |
| `pnpm format:check`                   | Check maintained source and test formatting.                                                       |
| `pnpm build:prod`                     | Build production artifacts in dependency order.                                                    |
| `pnpm bundle:production`              | Create the production bundle with API files in `production/api` and web files in `production/web`. |
| `pnpm build:prod:watch`               | Build production artifacts, then rebuild them after source or build-profile changes.               |
| `pnpm start:prod:api`                 | Start the built API with the generated non-secret production profile.                              |
| `pnpm start:prod:worker`              | Run the built appointment-expiry worker with that profile.                                         |
| `pnpm pm2:start`                      | Start the production API and appointment-expiry worker under PM2.                                  |
| `pnpm pm2:reload`                     | Gracefully reload the production processes after a successful build.                               |
| `pnpm pm2:status`                     | Show the production process status.                                                                |
| `pnpm pm2:logs`                       | Tail the API and appointment-expiry worker logs.                                                   |

## Production process management

PM2 supervises the emitted API and appointment-expiry worker as separate processes using [`ecosystem.config.cjs`](ecosystem.config.cjs). Build before starting or reloading them:

```powershell
pnpm install --prod
pnpm build:prod
pnpm pm2:start
pnpm exec pm2 save
```

The ecosystem uses the generated `apps/api/dist/.env` production runtime profile and accepts secrets such as `DATABASE_URL`, `JWT_SECRET`, email credentials, and browser paths from PM2's environment or the ignored `apps/api/.env` file. Do not place secrets in the ecosystem file or a tracked production profile. After deploying a new build, run `pnpm pm2:reload`; use `pnpm pm2:status` and `pnpm pm2:logs` to verify the rollout. Configure PM2's platform-specific startup integration only after confirming the service account, log location, and boot-time secret delivery; save the validated process list again after that setup.

## Portable API deployment bundle

Run `pnpm bundle:production` to recreate `production` as a release directory with two independently deployable artifacts: `production/api` holds the minimal API runtime, and `production/web` holds the built web static files. The API directory contains only `dist`, SQL migrations, the local `@medqueue/utils` runtime package under `node_modules`, its `vendor/medqueue-utils` installation source, a deployment-only `package.json`, `drizzle.config.cjs`, and `ecosystem.config.cjs`; source, tests, documentation, development scripts, and third-party modules are excluded. The web directory contains the Vite production output ready for its reviewed static host. The utility package is emitted as ESM, so the API can use its named imports at runtime. The generated API manifest declares all third-party runtime dependencies and declares `@medqueue/utils` as a local file dependency, so `npm install` retains or reinstalls it. After copying the directory to a Node.js 22+ server, run `npm install --omit=dev` from `production/api`, securely provide `DATABASE_URL`, `JWT_SECRET`, and any email or browser configuration, then run `npm run db:migrate` followed by `npm run pm2:start`. Deploy `production/web` through the web hosting configuration described in the web workspace documentation. When PDF reports are enabled, install Chrome or Chromium on the host and set `PUPPETEER_EXECUTABLE_PATH` accordingly. On local Windows development machines only, an unset path falls back to installed Microsoft Edge when Puppeteer's bundled Chrome cannot start; production deployments should always set the path explicitly. The output is ignored by Git and is regenerated from scratch on every bundle run.

## Release versioning

The root `package.json` defines the MedQueue Flow release version. GitHub Actions updates it when changes reach `develop`. Use `feat:` or `feat(scope):` in a feature PR title or commit subject to increment the minor number and reset the patch number to zero. Other changes increment the patch number. A merge commit counts once, using the highest bump indicated by its PR title and newly merged commits. Squash merges use the squash commit subject. Rebase merges and direct pushes count each new commit separately.

Use `pnpm version major --no-git-tag-version` in an intentional breaking release. A committed version change becomes the new baseline, and the workflow counts the changes that follow it. The workflow needs permission to push the version commit to `develop` using `GITHUB_TOKEN`. Run `node --test scripts/version-develop.test.mjs` to check the release rules locally.

The API build records the committed release number and, for a clean checkout, the Git revision in `dist/release.json`. Root System Status updates after the new API build goes live. A server poll can see the merge before GitHub Actions pushes its version commit, so the version update can appear on a subsequent rollout.

In **Root → Tools → System Status**, recent presence by role appears above four metrics for active users, database size, application disk usage, and API process memory. The App version panel below shows release and deployment details. Both sections refresh in place every 15 seconds while the tab is visible and check again when you return to the tab.

To estimate a historical version from a confirmed production baseline, use `node scripts/version-develop.mjs --preview-from <deployment-commit> <starting-version>` from `develop`. The preview replays the same rules through the current commit without editing the manifest. Older feature work without a `feat` marker counts as a patch.

## Publish a review branch

From the repository root, check that the working tree is clean and the current commit contains the changes you intend to publish:

```bash
git status -sb
git log -1 --oneline
```

Push the current commit to the named review branch. For example:

```bash
git push origin HEAD:patient-and-scheduling-updates
```

Replace the destination branch name for other reviews. If Git rejects the push because the destination has newer commits, reconcile the histories before retrying. Open a pull request into `develop` once the review branch is published.

## Contributor principles

- Follow [AGENTS.md](AGENTS.md) for repository conventions, focused validation, commits, and documentation requirements.
- Keep browser API calls in `apps/web/src/api.ts`; enforce authentication and authorization again in API routes and services.
- Keep reusable browser-safe and server-safe code in `@medqueue/utils`. Do not introduce Node-only dependencies into browser code.
- Preserve scope boundaries: patients access only their own records, facility users require an active authorized assignment, and root routes remain root-only under `/api/root/*`.
- Use validated inputs, parameterized queries, deliberate 4xx responses, and centralized unexpected-error handling.
- Preserve accessible, responsive UI behavior: keyboard access, visible focus, inline validation and feedback, pending states, and reduced-motion support.
- In administrator and root forms, keep “(optional)” inline with the field label and identify required fields with a red asterisk.
- Keep TipTap authoring and read-only content in a light, document-like canvas with dark text, independent of the surrounding portal theme.
- Keep Template Manager's Available data menu contract-driven: nested object properties are grouped by their full path, and repeatable collections insert a clearly bounded `each` section with item-property tokens rather than an unusable array value.
- Give every downloadable and legacy network report template a slug-specific row contract. Preserve its authorized structured row properties at render time and list them as `this.property` choices; keep `this.line` only for backward-compatible existing templates.
- Register Template Manager editor-ready callbacks once per editor instance; use a ref for the current parent callback so a parent render cannot cause a readiness-state update loop.
- Update the owning README and a relevant [ADR](docs/adr) when behavior, architecture, operations, authorization, or deployment changes.

## Seeding and large directories

Public and patient network directories load active facilities in 24-record pages and fetch the next page as the visitor scrolls. Patient views ask the API to rank the signed-in patient's city first, so the ordering remains correct across pages. A completed directory search is retained as the `search` URL query parameter; opening or refreshing either network route with that parameter immediately reloads the matching directory.

The normal development seed remains the small, idempotent demo fixture. Facility creation provisions every protected facility template within the creation transaction (and the database trigger covers other insert paths), so Template Manager starts with its default catalogue. Seeded confirmed, ongoing, and completed appointments name an active nurse or staff member assigned to the same facility as confirmer; their vital-sign record names that same facility-scoped operator. `pnpm api:db:seed:heavy-load` is intentionally separate: it is blocked in production and creates a fresh, idempotent large synthetic fixture with 20–30 organizations, 1,000–1,599 facilities distributed round-robin across those organizations, 10,000–20,000 patients, 3,000–3,500 doctors, 2,000–3,000 nurses/staff, 100,000–199,999 appointments, and 50–100 text-only announcements. It checks the clinical encryption key before writing. Synthetic fixture writes commit together, including the completion marker. An incomplete legacy seed is reported and requires a separate disposable database for a fresh run. It explicitly assigns every facility its protected template catalogue and distributes active operators across every facility before appointments are created; ongoing and completed appointments both receive vitals. Its organization, facility, and person localities are drawn from the seeded Philippine province, municipality, and barangay directory; exactly 25% of appointments are confirmed future visits. It uses only invented names, appointment notes, and Lorem Ipsum content; run it only against a disposable database.

`pnpm api:db:seed:production` deliberately omits all synthetic users, facilities, appointments, and announcements. It runs only `RootAdminSeed`, `CountriesSeed`, `PhilippinesSeed`, `RolesSeed`, `RootTemplatesSeed`, `SpecializationsSeed`, `TemplateDefinitionsSeed`, `FacilityTypesSeed`, and `AnnouncementTypesSeed`.

## Security and privacy

MedQueue Flow handles sensitive healthcare information. Apply least privilege throughout the product and development workflow.

- Never commit credentials, JWT secrets, database URLs, local `.env` files, real patient data, production seed data, or raw database errors.
- Treat demo data as development-only and never as production-safe.
- Keep uploads private and serve them only through authenticated, authorized routes. Validate uploaded content and do not expose filesystem paths.
- Keep real-time events and notifications privacy-minimized; do not include clinical free text, patient identities, filenames, credentials, or request payloads.
- Root Event Logs are a root-only operational audit surface. Its header and filters form one structural workspace, including a Recent 30 Days preset calculated in the configured portal timezone, followed by an activity table that shows the Philippine date and 12-hour time, actor, request method and path; the detail view also shows response status and only the allowlisted scalar identifiers or approved query filters submitted with the operation. Credentials, clinical content, file data, search text, and free text remain excluded.
- Keep the production CSP free of inline styles. Interactive layouts must use classes and stylesheet rules rather than React `style` props or runtime style mutations.
- Align production CORS, CSP, cookie security, proxy trust, and public application URLs with the deployed HTTPS origins. See the API and web workspace documentation before deployment.

Public ingress uses Cloudflare Tunnel `23a7e8f1-f776-4c1e-9f20-c15bf97a1345`.
Place its credential JSON in the ignored `.cloudflared/` directory using the
filename configured in `.cloudflared/config.yml`, then run
`bash .cloudflared/run-tunnel.sh`. Keep the runner's credential path aligned with
the tunnel configuration; never commit the credential file. See
[ADR 0120](docs/adr/0120-cloudflare-tunnel-public-ingress.md) for routing and origin
requirements.

## Further documentation

- The [server deployment checker](deploy/linux/README.md#monitor-the-develop-branch) monitors `develop` every minute and deploys new commits after unit tests, release preparation, and backups. It installs API packages, runs migrations, preserves API/web environment files, and keeps every deployment backup under `~/medqueue-backup`.
- [Linux deployment and PostgreSQL LAN access](deploy/linux/README.md)
- [Encryption design and production migration runbook](docs/crypto-documentation.md)
- [OpenSpec project guide](openspec/README.md) and [capability index](openspec/capability-index.md)
- [ADR-to-OpenSpec traceability](openspec/reference/adr-traceability.md) and [completed-change archive ledger](openspec/reference/archive-ledger.md)
- [Architecture decision records](docs/adr)
- [Web application documentation](apps/web/README.md)
- [API documentation](apps/api/README.md)
- [Shared utilities documentation](packages/utils/README.md)

### Post-deployment appointment smoke test

Use approved synthetic accounts and a designated QA facility in the deployed environment.

1. As the facility admin, create a same-day duty-only block and a bookable consultation block inside it with at least two slots. Verify both appear on the calendar.
2. As the patient, verify availability shows only the bookable times. Choose the second slot, submit, and verify that the request appears as Pending with a reference. Verify that the slot disappears from availability.
3. As the facility admin, confirm that reference and enter a synthetic building and room. As the patient, reload Appointments and verify Confirmed status and the instructions in Plan Your Visit.
4. As the assigned doctor, start the same-day visit, save a synthetic outcome, and complete it. As the patient, verify Completed status and the outcome. Record the release, reference, and result. If a request returns 500, record its endpoint and timestamp and check the deployed API log.
