# ADR 0162: Doctor removal guard

Status: Accepted (2026-12-05)

## Context

Removing, retiring or deactivating a doctor did not check for booked visits, which stranded patients.

## Decision

`assertNoOpenDoctorVisits` (`services/DoctorRemovalGuard.ts`) counts open visits handled by the doctor (pending or confirmed from today in Asia/Manila, or ongoing, by the attending doctor or else the appointed doctor), optionally within one facility. Facility member removal (single and bulk), assignment removal and the root retire and delete paths call it inside their transaction and answer 409 when the count is not zero. There is no automatic reassignment; staff move or cancel the visits first. A facility also keeps at least one active administrator (409 otherwise).

## Migration and rollout

No migration; deploy with the API. Rollback: revert the API.
