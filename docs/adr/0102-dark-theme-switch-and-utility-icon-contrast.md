# ADR 0102: Preserve dark-theme switch and utility-icon contrast

**Status:** Accepted

## Context

The light thumb of the shared theme switch obscured the moon icon when dark mode was selected. Utility cards also lost the visual boundary around icons that use pale mint containers in light mode because dark-theme utility-fill normalization merged them into the page surface.

## Decision

When the shared switch is checked in dark mode, render its thumb in deep teal while retaining the light moon stroke above it. Use the `portal-accent-icon` semantic class for utility-card icon tiles and render it with a deep-teal background and mint icon color in dark mode, with a brighter teal hover state.

## Consequences

Theme state remains immediately legible without changing theme persistence, authentication, routes, or API calls. Utility launch cards retain their light-mode hierarchy and visible focus behavior in both themes.
