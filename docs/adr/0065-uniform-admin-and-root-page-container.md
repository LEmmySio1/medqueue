# ADR 0065: Uniform administrator and root page container

## Context

The administrator and root dashboards share navigation patterns, but their shells and a number of detail or shared views applied different outer widths and padding. Moving between portal destinations could therefore shift the content column.

## Decision

Both administrator and root portals retain responsive shell padding and use the full available content width from the medium breakpoint upward. Child pages, detail views, and shared portal components consume their shell width without adding an outer max-width or duplicate page padding. Local content widths remain available only for elements that need a readable measure, such as a form or explanatory copy.

Portal header padding is opt-in through the shared header-content class. This prevents a generic first-child selector from altering title bands, nested header layouts, or avatar-first record headers. Both navigation systems expose the authorized self-service profile form; root uses the existing root-capable profile endpoint and remains independent of facility context.

## Consequences

Administrator and root dashboard, management, and detail routes can use the available desktop workspace. Structured headers retain their deliberately defined padding while standard page headers stay consistent. The root profile route is protected by the existing root guard and API role authorization; it does not add facility context. Verify representative dashboard, list, management, detail, and profile routes in both portals, then run the web build and formatting check.
