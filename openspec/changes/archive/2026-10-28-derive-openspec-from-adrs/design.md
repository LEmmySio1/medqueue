# ADR provenance and completion design

## Context

The source directory is `docs/adr` (the requested `docs/ard` is a transposition). It initially contains 148 decisions, including duplicate numeric identifiers, explicitly superseded records, amended decisions, and references to retired behavior. ADR 0138 records the new documentation/archive method.

## Goals / Non-Goals

Account for every source ADR, derive concrete behavioral contracts, preserve provenance/conflicts, and archive completed OpenSpec changes truthfully. Do not treat ADR acceptance as test evidence, claim every historical paragraph is current, change application behavior, implement product aspirations, or mark production rollout complete.

## Decisions

Use full ADR filenames and SHA-256 source fingerprints. Map each decision to one or more named requirements, with source links inside the affected specs. Group overlapping decisions by capability rather than creating 148 speculative implementation changes. Label superseded portions and unresolved discrepancies explicitly. Preserve original ADR content.

Move pending production operator work into `rollout-production-clinical-encryption` and leave its tasks unchecked. Archive completed development/documentation changes only after their retained tasks and validations pass. Use normal delta synchronization for the development change and explicit skip-sync for this already-synchronized documentation consolidation.

## Risks / Trade-offs

A requirement derived from a decision is an intended contract, not certification of runtime conformance. Later decisions can amend only part of an earlier record; notes must be precise rather than deleting history. Source hashes detect changed inputs but do not decide which decision is correct. Link paths must remain valid after a change moves deeper into archive.

## Migration Plan

This is documentation maintenance only. Validate source coverage/hashes, requirement targets, local links, formatting, and strict OpenSpec structure. Inspect complete-task status before archive and keep private production evidence out of Git. No database migration or production build is required.

## Open Questions

The existing expiry-policy, portable-bundle wording, and other recorded code/decision differences remain visible in the traceability notes rather than being silently changed by this documentation task.
