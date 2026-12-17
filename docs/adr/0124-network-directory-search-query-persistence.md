# ADR 0124: Persist network directory searches in the URL

## Status

Accepted

## Context

The public and patient portals share a debounced facility-network search. Previously, its keyword existed only in React state, so a page refresh lost both the visible text and the directory result set.

## Decision

The shared network directory component treats the optional `search` query parameter as the initial search value on both `/our-network` and `/patient/our-network`. Once a debounced keyword is ready for the existing network API request, the component writes its trimmed value to that parameter with history replacement. Clearing the keyword removes the parameter. Because the debounced value is initialized from the URL, a non-empty `search` parameter is submitted to `GET /api/public/network` on the initial render without waiting for user input.

## Consequences

Directory searches can be refreshed, bookmarked, and shared without changing the public API contract or exposing additional information. The patient portal continues to apply its authenticated city-priority hint independently of the public search parameter.

## Verification

Run `pnpm --filter @medqueue/web lint`, `pnpm --filter @medqueue/web build`, and the network-directory integration tests. Visit `/our-network?search=clinic` and `/patient/our-network?search=clinic`; verify that the input is prefilled and the first API request includes `search=clinic`. Type a new keyword, wait for the debounced request, and confirm the URL updates; clear it and confirm the parameter is removed.
