# Facility type descriptions

## Context

Root users can create network-wide facility types, and the root directory already displays each type's description. The creation endpoint previously accepted only a name, leaving the stored description unavailable at creation time.

## Decision

Allow `POST /api/root/facility-types` to accept an optional string description. Trim it, limit it to the existing `facility_types.description` column capacity of 255 characters, and persist blank values as `NULL`. The root Facility Types creation dialog exposes the same optional limit with labeled helper text and a character count.

## Consequences

New types can be meaningfully described as they are created without a migration or an active-facility context. Root-only authorization and duplicate-name protection remain unchanged.
