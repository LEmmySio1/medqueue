# ADR 0048: Expose A Privacy-Safe Public Care Directory

**Status:** Accepted

## Context

The public home page introduces MedQueue Flow's connected-care direction and links visitors to a dedicated Find Care route. The existing Find Care interface already searched only doctors and facilities, but its response included patient-only facility contact and opening-hours details.

## Decision

`GET /api/public/directory/search?type=doctor|facility&q=…` is the only unauthenticated directory endpoint. It requires a valid type and at least three query characters, returns at most 50 active records, and uses an explicit response allowlist: doctor name, specialization, and active facilities; or facility name, type, address, associated doctors, and specializations. Its doctor scope matches complete and partial names plus specialization names. The public `/find-care` page and patient Find Care reuse `CareDirectorySearch`, whose scope selector is limited to doctors and facilities.

The patient-only `GET /api/directory/search` retains its authorization and richer facility directory response. It accepts either an empty keyword, which lists the available results in the selected doctor, specialization, or facility category, or a keyword of at least three characters. Its doctor scope matches the complete first-name/last-name display value in addition to individual name and specialization matches, so patients can search a doctor's full name. Root routes remain root-only and database-wide. Operational search remains authenticated, facility-authorized, and able to search its role-specific protected record types. The public directory never returns patient, appointment, account, internal assignment, contact, or sensitive clinical data.

Directory results default to a list and offer an accessible icon-button switch to a responsive card deck. The presentation changes only layout; both displays retain the same privacy-safe result fields and details dialog.

## Consequences

Anonymous visitors can search the care network at `/find-care` before registration without receiving a JWT. Signed-in patients can browse a selected care category before refining it with a keyword, without widening authorization or the directory response. API and web deployments must roll out together so the patient page has an available directory route. No database migration is required.

## Verification

Run the web and API production builds, `pnpm --filter @medqueue/web test:integration`, `pnpm format:check`, and manually verify a logged-in empty-keyword search for each patient Find Care category plus a logged-out search at `/find-care` for each allowed type. Confirm the public endpoint rejects an empty keyword, attempts to use any other type return 400, and protected root, operational, patient, and appointment APIs remain authorization-gated.
