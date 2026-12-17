# API guidance

## Boundaries

- Keep routes in `src/routes`; place controllers, services, models, and middleware under `src/app`.
- Validate request input at controllers and use parameterized SQL or Drizzle. Preserve JWT role, patient-ownership, and active-facility authorization checks.
- Root reporting lives under `/api/root/*`, requires `root`, is database-wide, and accepts no facility filter.
- Keep release monitoring read-only and root-only. Allowlist the release identifiers and deployment state returned from the server checker snapshot.
- Keep `/dashboard/overview` before `/dashboard/:role`.

## Domain rules

- Patient profile endpoints derive identity from the token subject, whitelist editable fields, and synchronize the account display name.
- Operational search validates the role/category matrix and authorized active facility for every request; patient-facing directory results remain privacy-minimized.
- Scope daily queues to an active assigned facility and the Philippine date. Doctors see visits they handle, including ongoing consultations from earlier days. Facility admins see all current-day statuses. Queue-in rechecks the appointed doctor, referral access, date, status, and the one-ongoing-consultation rule.
- Doctor vitals writes require the attending doctor, an active assigned facility, and an ongoing consultation. Keep corrections on the shared appointment vitals record and preserve the original recorder.
- Book walk-ins through the shared same-day scheduling lock. Keep new desk-only profiles inactive and save the profile, appointment, and notification atomically.
- Treat doctor names as person-profile data: join through `doctors.user_id` and `users.person_id`; do not add name columns to `doctors`.
- Keep seeds idempotent, transaction-safe, and routed through `SeedLogger`. When adding facility-scoped template definitions, seed the definition, reconcile missing facility assignments, and preserve provisioning for every facility-creation path. Demo credentials and synthetic data stay development-only and are never logged.
- Background workers must be independently runnable, use the Asia/Manila calendar for appointment dates (the `TIMEZONE` variable is ignored; ADR 0158 supersedes the timezone part of ADR 0066), be safe when multiple instances run, and log only operational appointment identifiers and aggregate counts—never patient information. The appointment-expiry worker selects pending or confirmed appointments dated before today in Asia/Manila, in one transaction that also closes linked pending referrals and relocations and notifies the patient and receiving doctor; do not broaden it to today or later dates without an explicit domain decision.
- PDF reports use an explicitly configured `PUPPETEER_EXECUTABLE_PATH` in deployments. Only an unset Windows development path may fall back from Puppeteer's bundled browser to an installed Microsoft Edge executable; do not broaden that fallback to production operating systems or override an operator-supplied path.
- Clinical narrative columns use `clinicalText` for ORM encryption. Raw SQL must call `encryptClinical` on writes and `decryptClinicalResult` on reads, including nested JSON reports. Preserve column contexts, authorization, and versioned envelopes; never log SQL parameters or key material. Keep encryption keys outside Git and container images.
- Preserve clinical-backfill preflight, coordination, resumability, and verification; follow `../../docs/crypto-documentation.md` for write prerequisites. Development checks do not establish production rollout completion.

## Documentation and verification

- Update this file, `README.md`, and `docs/adr/` for API behavior, contract, rollout, or authorization changes.
- Run `pnpm --filter @medqueue/api build` or documented focused TypeScript validation. See the root `AGENTS.md` for repository-wide rules.

- Doctors confirm or cancel only visits they handle (appointed or attending doctor); admin, staff and root stay facility-wide (ADR 0165). Template and announcement HTML is rebuilt by `services/HtmlSanitizer.ts` on save (ADR 0164). `requireObjectBody` turns a missing request body into `{}` (ADR 0161).
- Keep operational logs free of request query strings, clinical reasons, free-text subjects, and raw database failures. Transient retention cleanup must remain bounded and idempotent; medical-record deletion requires an approved retention policy.
