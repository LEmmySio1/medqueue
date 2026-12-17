# Derive the OpenSpec baseline from architecture decisions

## Why

The existing baseline does not show which requirement reflects each historical ADR. Full filenames are needed because several ADR numbers repeat, and older accepted text can conflict with later decisions or current source. Completed development work also needs a truthful archive boundary.

## What Changes

- Expand capability specs with reviewed decision-derived requirements and scenarios.
- Add complete ADR provenance, full-filename mapping, source hashes, and supersession/discrepancy notes.
- Explain the distinction between documented decisions, verified code, and actual production completion.
- Transfer pending production rollout tasks and archive only completed change items after validation.

## Capabilities

### New Capabilities

Documentation areas for workspace engineering, product-direction claims, data modeling, browser lifecycle, development fixtures, shared portal controls, and release/ingress operations. These describe existing decisions rather than implementing seven new runtime features.

### Modified Capabilities

Existing main specs receive ADR-backed detail and evidence. Main specs are synchronized directly in this documentation-only consolidation, so `skip_specs: true` prevents duplicate delta application at archive.

## Impact

OpenSpec main specs/references and README links, plus ADR 0138. No product source, secrets, database contents, dependencies, or production configuration change. Source ADRs remain in place rather than being moved into OpenSpec archives.
