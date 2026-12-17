# ADR 0011: Allow privileged roles to manage the global patient directory

**Status:** Accepted

## Decision

Only root users can access and manage the global patient directory without a selected facility or assignment check. Root and administrator users can manage doctors, nurses, and members only within an authorized selected facility. Patients are accounts rather than facility members. Appointment records remain facility-scoped.

## Consequences

Patient-directory access does not grant access to appointments outside the caller's authorized facility workflows. Facility switching remains relevant to workforce and member administration, not to the root patient directory.
