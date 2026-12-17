# ADR 0094: Clarify clinical-intake actions and filter appointment follow-ups

**Status:** Accepted

## Decision

The Clinical Intake action uses **Record vitals** when no vitals record exists and **Update Vitals** after one is saved. Its dialog submit action uses **Save** for an initial record and **Update** for an existing one. Before an existing vitals record is changed, the portal requires an explicit warning confirmation. The queue response carries an explicit record-presence flag, so this state remains accurate even if the saved record has no populated vital values. The operations appointment register provides a Visit type filter for all visits, follow-up visits, or non-follow-up visits. The API validates the filter and applies it inside the existing facility-scoped, paginated query.

Nurses can download facility appointment reports only when the selected status is Confirmed or Completed. The client presents only those choices and the API enforces the same rule.

File Manager exposes Upload files as the third tab in both facility and root portals, so it does not duplicate the action with a page-header upload button. Facility tabs retain their natural widths rather than stretching to fill the workspace.

Appointment register views navigate to a dedicated, printable appointment-details route. Print mode hides the portal shell and the page supplies a document print action.

For nurses and staff, a same-day confirmed or ongoing appointment detail links to Clinical Intake with its appointment identifier. Clinical Intake opens the existing Record vitals form for that selected appointment.

The Today’s Appointments register exposes the same Record vitals action for nurses and staff on eligible rows.

The shared tab primitive uses a filled teal selected state with a white foreground in light and dark themes, preserving selected-label contrast.

## Consequences

The change does not alter appointment state. Clinical Intake lists only confirmed, ongoing, and completed appointments scheduled for the current Philippine date, ordered by scheduled date and time. Completed cards replace the vitals action with an **Outcome** link to the authorized appointment details; existing API authorization continues to allow vital-sign writes only for same-day confirmed or ongoing appointments. The broader Today’s Appointments register can also contain cancelled visits, so its total can be higher.
