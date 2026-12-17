# ADR 0165: Doctors confirm or cancel only the visits they handle

Status: Accepted (2026-12-05)

## Context

`POST /admin/appointments/:id/confirm` and `/cancel` allow the doctor role, and the update filtered only on appointment and facility, so a doctor could act on another doctor's visit or on a visit transferred by referral by guessing its id.

## Decision

For the doctor role the API requires the signed-in doctor to be the appointed or the attending doctor of the visit, else 403 'You can only act on visits you handle.', and the update also applies `referralVisitAccess`. Admin, staff and root keep facility-wide control. The register rows return `isCurrentDoctor` (details already did) so the UI hides the buttons; hiding is cosmetic only.

## Migration and rollout

No migration; deploy the API, then web. Rollback: revert the API.
