# ADR 0004: Make README, contributor guidance, and ADRs part of every approved change

**Status:** Accepted

## Context

MedQueue Flow spans a web application, operational dashboard, API, database schema, and sensitive authorization boundaries. Implementation-only changes make operational behavior and rollout requirements difficult to discover.

## Decision

Every repository change, including implementation, configuration, documentation, tests, and tooling, must update the relevant README, `AGENTS.md`, and an ADR under `docs/adr/` in the same change. Contributors update an existing ADR when it documents the affected decision; otherwise they create an ADR that records the change.

README, contributor-guidance, and ADR work are treated as pre-approved implementation work. Contributors do not wait for an additional request before adding them.

## Consequences

Changes take slightly longer to complete, but users and maintainers receive a usable record of behavior, security constraints, migrations, verification expectations, and contributor obligations with each delivery. Documentation should remain concise and describe the delivered system rather than planned behavior.
