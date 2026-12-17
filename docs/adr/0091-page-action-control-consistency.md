# ADR 0091: Standardize portal page-action controls

**Status:** Accepted

## Context

Administrator and root page headers place search, filters, and actions in the shared `PageActions` surface. Mixed control heights and label wrappers around non-checkable controls made these toolbars visually inconsistent and caused unnecessary label markup.

## Decision

Apply one fixed 2.5rem height to text inputs, date controls, searchable dropdown triggers, and buttons within `PageActions`; explicitly reset the dropdown wrapper's default top margin in that context. Direct search inputs receive a non-interactive search icon, descriptive placeholder, and visible focus treatment. Use explicit accessible names for non-checkable controls without rendering visible label text. Page-action filters use the shared `SearchableDropdown` rather than native selects, and their selected summaries remain single-line so they cannot alter the control-bar height. Retain native labels for checkbox and radio controls, where the association is required for their interaction pattern.

## Consequences

Page-action bars align consistently across root and administrator portals while retaining accessible names for every input. The change is presentational only and does not affect list filters, authorization, or requests.
