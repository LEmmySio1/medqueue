# ADR 0089: Use shared loading skeletons in data tables

**Status:** Accepted

## Context

Directory and operational tables previously replaced their table body, or the entire table, with text-only loading messages. This caused visible layout shifts and made a loading list look unlike the content it would become.

## Decision

Use the shared `TableSkeletonRows` component in data-table bodies while their requests are pending. Each consumer provides its rendered column count and sets `aria-busy` on the table body. The component supplies a single screen-reader loading announcement and marks the visual placeholders decorative.

## Consequences

Tables retain their headers, dimensions, and responsive scrolling treatment during loading. Existing empty, error, pagination, authorization, and data-fetching behavior remains unchanged. New data tables should reuse this component instead of introducing text-only table loading rows.
