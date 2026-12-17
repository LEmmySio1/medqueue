# ADR 0092: Retain list content during refreshes

**Status:** Accepted

## Context

Refreshing portal lists previously switched their populated table bodies to skeletons or loading copy. This removed current rows while a request was pending and made it difficult to retain visual context.

## Decision

Use the shared `ListLoadingOverlay` for populated root and administrator lists. A refresh keeps current rows mounted and overlays a concise pending state until the request settles, including when it fails. Skeleton rows remain for the first request when no rows have been received.

The shared Refresh button uses a two-arrow circular icon that clearly communicates synchronization.

## Consequences

List refreshes preserve visible content and layout while retaining the existing request, error, authorization, and pagination behavior. New portal lists should compose `ListLoadingOverlay` rather than replace populated content during refreshes.
