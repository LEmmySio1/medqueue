# ADR 0112: Provide a patient-only outcomes workspace

**Status:** Accepted

## Context

Patients need a focused place to review the clinical conclusion of completed visits without mixing those records into future or in-progress appointments.

## Decision

Add patient-only `/patient/outcomes` and `/patient/outcomes/:referenceCode` routes. The register derives its entries from the existing patient-owned appointments response and displays only completed appointments. Reference codes open a completed-record view that places diagnosis and prescription or care instructions before supporting appointment details and recorded vitals. The existing patient-owned appointment-detail API remains the authorization boundary; the outcome view rejects non-completed records in the client presentation.

## Consequences

The patient navigation gives Outcomes a dedicated destination immediately after Appointments. No new clinical data is stored and no facility, root, or other patient records are exposed. Patients without completed visits receive an explicit empty state, and incomplete clinical outcomes remain clearly identified without inventing data.
