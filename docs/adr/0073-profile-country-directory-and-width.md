# ADR 0073: Full-width profile forms with the country directory

## Status

Accepted

## Context

Patient, operational, and root users share the same self-service profile form. The patient route previously added a narrower form container inside the portal shell, while Country was a free-text field despite the application maintaining a seeded `countries` reference table.

## Decision

The shared profile form uses the entire width provided by its portal shell for every role. It loads all pages of the authenticated countries resource and renders Country with the shared searchable dropdown. The submitted value remains the selected country's ISO alpha-2 code, preserving existing person records and defaults such as `PH` while giving users country names to search and select.

## Consequences

Profile layouts stay aligned with their portal content boundaries without creating role-specific width rules. Country selection is consistent with the maintained database directory; users cannot introduce arbitrary country values through the profile interface. The API continues to validate required profile data and enforce authorization on both the profile and country-resource requests.
