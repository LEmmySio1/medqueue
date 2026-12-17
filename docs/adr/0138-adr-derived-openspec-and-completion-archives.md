# ADR 0138: Trace OpenSpec requirements to ADRs and archive completed work

Date: 2026-10-28

## Context

The initial OpenSpec baseline summarized major implementation areas but did not trace every decision under `docs/adr`. Historical ADRs overlap, repeat numeric identifiers, and sometimes contain superseded presentation or deployment details. Accepted decisions do not prove that production rollout occurred. The completed encryption implementation change still mixed development tasks with unexecuted production tasks.

## Decision

Preserve the ADR files and use full filenames as stable decision identities. Maintain an ADR-to-requirement crosswalk with source hashes, capability links, and explicit disposition notes. Derive testable SHALL/WHEN/THEN contracts from reviewed decisions, reconciling superseded clauses against later decisions, current contribution rules, and targeted source evidence rather than blindly copying historical text.

Keep source-reviewed and decision-derived requirements distinguishable through evidence links and document known discrepancies. Product objectives remain objectives until implemented; a traceability row is not a runtime conformance certificate or completion finding.

Archive an OpenSpec change only when its retained implementation/documentation tasks and focused verification are complete. Transfer unexecuted production work into a separately named active rollout change before archiving completed development work. Record the transfer explicitly; do not check off the production tasks or create an implementation-completion archive for every accepted historical ADR.

Use normal validated spec synchronization when an existing implementation change has outstanding deltas. For a documentation-only consolidation whose main specs are already written, explicitly skip duplicate spec synchronization during archive while retaining the proposal, design, tasks, and completion evidence. Preserve source provenance links after the archive path changes.

## Consequences and verification

The crosswalk includes every ADR present in the source inventory and detects duplicate/missing identities without relying on numeric prefixes alone. Source hashes must be refreshed whenever an ADR changes. Strict OpenSpec validation, local-link checks, traceability coverage checks, and focused formatting validate this documentation work; they do not replace application tests or production recovery evidence.

The encryption rollout remains active until operators verify backups/key recovery, stop outdated writers, complete preflight/conversion/final verification, and restart the updated services. Historical ADRs remain under `docs/adr`; only completed OpenSpec change folders move into `openspec/changes/archive`.
