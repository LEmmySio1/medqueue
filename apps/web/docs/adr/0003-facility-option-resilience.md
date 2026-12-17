# ADR 0003: Keep Facility Selectors Resilient To Incomplete Display Data

## Status

Accepted

## Context

Facility selector width and search behavior used an address value supplied by API data as though it were always present. A facility response without an address caused a client-side exception and a blank dashboard route.

## Decision

Treat facility addresses as optional browser data. Shared facility selector helpers normalize absent address and city values to empty strings for sizing and filtering. The component renders “Address Unavailable” when address context is displayed but unavailable.

## Consequences

Facility switching and booking remain usable with incomplete display metadata, while search continues to match the available name, address, and city fields.

## Verification

Run `pnpm --filter @medqueue/web test:unit` and `pnpm --filter @medqueue/web build`.
