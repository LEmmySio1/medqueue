# Staff-assisted same-day walk-ins

## Decision

Facility staff book walk-ins from the front desk dashboard using an available same-day slot on the Philippine calendar. The appointment starts pending and uses the existing confirmation, intake, consultation, cancellation, and rescheduling workflows.

Staff can select a patient from the facility roster. A patient with an online account can provide their exact account email and birth date at the desk to book on that account. A first-time patient can provide their name and birth date for a desk-only record. Facility-local name and birth date matches require staff to review the existing record. The system does not merge identities.

The existing patient foreign key requires a user row. Desk-only profiles use an inactive user with an internal address and an undisclosed random password. The facility roster hides the internal address. Desk-only patients receive their visit reference and time from staff. Enabling online access to an existing desk-only record requires a separate identity-verification process.

The scheduling lock protects availability checks and serializes first-time registration at the same facility. The profile, patient role, appointment, and notification are written in one transaction. The appointment stores the staff actor as walk-in provenance and the facility register and daily appointment cards display a Walk-in label.

## Deployment

Apply migration `20261113130000_walk_in_appointments` before deploying the API. Existing appointments retain their current classification. The desk uses the standard booking workflow for a later date when same-day slots are exhausted. A waiting list and clinical triage are outside the scope of this workflow.
