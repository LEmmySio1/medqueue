# ADR 0015: Reuse accounts and cap active roles during member provisioning

**Status:** Superseded by ADR 0017

## Decision

Each account has one active role. Member provisioning reuses an active account with the submitted email only when the requested role matches. Admin, staff, and nurse roles create a `staff_facilities` assignment; doctors create a `doctor_facilities` assignment and require a specialization selected from the specialization table. The member list displays the account role once.

## Consequences

Provisioning avoids duplicate accounts and keeps facility assignments tied to the chosen role. Public patient registration rejects an existing email.
