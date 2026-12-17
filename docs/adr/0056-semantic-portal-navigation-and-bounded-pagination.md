# ADR 0056: Semantic portal navigation and bounded pagination

## Status

Accepted

## Context

The admin and root portal sidebars previously mixed portal-specific glyphs with labels whose meaning was not always apparent in the collapsed sidebar. List pages also repeated Previous/Next pagination markup, which gave people no direct way to reach a known page.

## Decision

Use the shared navigation icon set with a label-specific glyph for every admin and root main-navigation destination. Keep Facility Types out of the root sidebar because it is a facilities-management action. The root Facility Management page presents Facilities and Facility Types with the shared accessible tab control; each tab retains its direct URL (`/root/facilities` and `/root/facilities/types`) for navigation and refresh resilience.

Introduce the shared `Pagination` component for portal data lists. It retains Previous/Next controls and accepts a page number through an accessible numeric input. The component commits on Enter or focus loss and clamps requests to the inclusive range from 1 through the API-provided total pages. Existing page-size selectors remain caller-owned children of the shared control.

The pagination summary occupies its own responsive region, while caller-owned controls and page navigation stay grouped together. At the small-screen breakpoint, the regions stack with an intentional gap; at wider widths, they align at opposing edges of the list footer.

## Consequences

Portal navigation is clearer in both full and icon-only sidebar modes, and related root facility tasks stay together. People can jump directly to a page without generating out-of-range requests. Pagination footers remain evenly spaced and readable when they include a page-size selector or wrap on a narrow screen. This is a client presentation change only: API pagination, facility scoping, root authorization, and patient-data protections are unchanged. Verify with the web build, the Facilities page action, a list with a page-size selector at desktop and narrow widths, and by entering values below 1, above the last page, and valid in-range values.
