# ADR 0121: Present a privacy-safe active facility network

**Status:** Accepted

## Context

The public portal needed a clear network view beyond ad-hoc Find Care searches. Patients also need a quicker way to identify nearby facilities and begin an appointment request from a chosen facility.

## Decision

`GET /api/public/network` is an unauthenticated, privacy-safe endpoint returning only active facilities, their type and location, active assigned-doctor count, and active specializations. Its bounded optional search term matches facility name, address, city or province, and available specializations. It also accepts exact facility-type, city-and-province, and one-or-more-specialization filters, where selected specializations use an any-match rule. `GET /api/public/network/filters` returns only the active directory's types, specializations, and city/province pairs for those controls. Neither endpoint exposes clinician identities, facility contact details, schedules, patient data, appointments, or internal assignments.

The public `/our-network` page presents these records as responsive, text-led facility cards in a Pinterest-style masonry deck, allowing each card to retain its natural height. It has an accessible, debounced search field and a disclosed advanced-filter area whose controls are vertically centered. The search guidance and filter trigger share a responsive row, with the trigger aligned to the opposite edge on wider screens. The compact filter dropdowns use their selected value or placeholder as the visible cue while retaining accessible control names. When a signed-in patient opens either network URL, the page fetches that patient's city from the existing profile endpoint and applies it as the API's pre-pagination ordering hint. It renders the Near Me filter when a saved city exists, exposes Book now with the existing patient booking modal, and makes a facility name link to the patient-only `/patient/facilities/:facilityId` profile. `GET /api/patient/facilities/:id` is patient-only and returns the active facility's patient-safe contact and hours information with active assigned doctors and their specializations; it exposes neither patient data nor operational metrics. The public view does not claim a device-distance calculation because facility coordinates are not stored. Patient navigation keeps Find Care as the first item, followed by Our Network, so appointment search remains the primary portal entry point. The API still verifies the selected schedule and authorized patient when an appointment is created.

## Consequences

The public and patient portals share a consistent description of the active care network while preserving public privacy boundaries. A facility's inactive status, inactive doctor assignment, inactive doctor account, or inactive specialization removes it from the respective network summary. No database migration is required.

## Verification

Run the web and API production builds and `pnpm format:check`. Confirm `/our-network` works when logged out, but gives signed-in patients local-first ordering, Near Me, booking, and facility-profile actions; confirm `/patient/facilities/:facilityId` redirects unauthenticated visitors to sign-in and lists only patient-safe facility and active-doctor data; confirm Book now preselects the chosen facility before the normal appointment request validation runs.
