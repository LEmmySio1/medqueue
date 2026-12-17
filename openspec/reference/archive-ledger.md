# OpenSpec archive ledger

Review date: 2026-10-28. This ledger records actual OpenSpec completion decisions; it does not mark every accepted historical ADR as an implemented or deployed change.

## Eligibility review

| Change                                                                                                                                | Disposition                       | Evidence / remaining work                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [document-project-and-harden-clinical-backfill](../changes/archive/2026-10-28-document-project-and-harden-clinical-backfill/tasks.md) | Archived completed development    | Commit `eb325435` contains the implementation/documentation. All retained tasks are complete, normal spec synchronization succeeded, and archived-task validation passed. Original production tasks were transferred unchecked into the active rollout. |
| [derive-openspec-from-adrs](../changes/archive/2026-10-28-derive-openspec-from-adrs/tasks.md)                                         | Archived completed documentation  | Main specs were consolidated directly from reviewed decisions; explicit skip-sync prevented duplicate application. Source coverage/hashes, requirement targets, links, formatting, and strict validation passed before archival.                        |
| [rollout-production-clinical-encryption](../changes/rollout-production-clinical-encryption/tasks.md)                                  | Active; not eligible for archival | Production release/key provisioning, verified backups/restore, maintenance, preflight/apply/verification, restart, and authorized-read checks have no execution evidence.                                                                               |

## Source history policy

All source ADRs remain in `docs/adr`. Duplicate numeric identifiers are disambiguated by complete filenames. Superseded ADR portions remain visible in the [traceability register](adr-traceability.md). An accepted decision or a successful documentation validator is insufficient evidence for a retrospective implementation/deployment archive.
