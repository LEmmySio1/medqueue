# ADR 0072: Present patient appointments as status-specific table pages

## Status

Accepted

## Context

The patient appointment register used card rows and an All tab. That mixed every appointment state into the first view, made the preferred pending requests less immediate, and used uneven tab labels for state counts.

## Decision

Start the patient appointment register on the Pending tab and remove All. Render only the selected status panel, using the existing local pagination boundary for that status. Present its rows in the shared responsive table grid with schedule, facility, clinician, a dedicated Follow-up indicator, visit details, and permitted cancellation action columns. A green circular check represents a follow-up visit; a non-follow-up row remains visually blank in that column. The selected tab already supplies the status context, so rows do not repeat it. The table keeps its horizontal and vertical portal overflow treatment.

Use equal-width status tabs across the available register width. Each tab includes a semantic count chip for that appointment state. The tab strip has no bottom container border, while the selected tab retains its state indicator. The shared tab control accepts an opt-in equal-width mode so other tab lists preserve their current sizing.

## Consequences

Patients begin with requests that are most likely to need attention, while every other state remains one accessible tab switch away. Inactive status content is not mounted in the page. This is a presentation-only change: patient ownership, cancellation eligibility, response data, and pagination limits remain unchanged. Verify the Pending default, tab keyboard navigation, equal-width tabs and count chips, each empty state, table overflow on narrow screens, pagination per status, and cancellation for pending or confirmed appointments.
