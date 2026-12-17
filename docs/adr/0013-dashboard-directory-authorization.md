# ADR 0013: Authorize dashboard directories by scope and role

**Status:** Accepted

## Decision

Root and administrator users manage doctors, nurses, and members only through an authorized active facility. Only root users can manage the global patient directory. Doctor, nurse, and member tables omit internal IDs, though the API preserves them for authorized actions.

## Consequences

Dashboard route guards and API endpoints enforce the same scope. Patient identity remains separate from facility membership.
