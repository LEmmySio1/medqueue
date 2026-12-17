# ADR 0058: Keep dense listing actions and email values readable

**Status:** Accepted

## Context

Root and facility portals use both shared and page-local data tables. Multi-action appointment rows could squeeze or wrap their controls, while long email addresses could force columns wider than the available viewport.

## Decision

Action cells size to their inline control group and retain non-wrapping buttons; narrow viewports use the existing table horizontal scroll region instead of breaking button placement. The shared `EmailAddress` control constrains listing email values, renders an ellipsis when needed, and exposes the complete address through a native hover tooltip. It may retain a `mailto:` link where the existing listing already provided one.

## Consequences

Root and facility listings retain compact, predictable rows without changing data, routes, authorization, or email behavior. Full email values remain accessible by pointer hover, while keyboard and assistive-technology users retain the untruncated text content.
