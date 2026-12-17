# ADR 0001: Appointment Conflict and Facility Validation

## Status

Accepted

## Decision

Patient appointment creation rejects a duplicate non-cancelled appointment for the same patient, date, and time. The API returns the existing appointment summary with a conflict response so the patient side can show its details.

Appointment creation also revalidates that the selected facility is active and that the doctor remains actively assigned to it. The public facility directory only returns active facilities.

## Verification

Run the API TypeScript validation from `apps/api` and exercise the patient appointment endpoint with an authenticated patient session.
