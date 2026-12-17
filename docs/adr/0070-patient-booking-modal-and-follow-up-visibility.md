# ADR 0070: Use modal patient booking and expose follow-up visit type

**Status:** Accepted

## Context

The patient appointment page previously split booking and appointment history into adjacent cards. This constrained the register on wider screens and made booking compete with reviewing an existing care timeline. Follow-up status was stored on appointments but was not consistently visible in every authenticated portal register.

## Decision

Keep the patient appointment register full width and bounded by the visible portal area, with its records scrolling internally and pagination limiting each view. Open the existing patient booking form in the shared accessible modal from the appointment header. Patient Find Care defaults to thumbnail cards, places its card-view control before the list control, and provides a patient-only booking handoff. Facility results preselect the facility. Doctor and specialization results are facility-specific, so they preselect both the assigned facility and doctor; the patient then selects an available schedule. Its primary label presents the localized date and 12-hour time, while the clinician and specialization remain supporting context. The selected schedule supplies the request date and time, so the modal does not offer separate date or time inputs.

Expose follow-up status in the patient appointment register, the facility appointment queue, and the root appointment register and detail response. Public discovery remains privacy-safe and does not offer booking controls or appointment visit-type data.

Search the patient register’s own records by reference, facility, doctor, scheduled date, or scheduled time. Apply search and the status filter before pagination and reset to the first page when either changes.

## Consequences

The shared modal preserves focus management, Escape dismissal, and focus restoration for booking. Find Care opens it without leaving the search results and routes to the appointment register only after a successful request. The patient register reserves a bottom gap within the portal layout instead of extending to the viewport edge. The root appointment list includes `isFollowup` as a display-only response field; facility and patient endpoints already returned it. The authenticated patient directory response includes the doctor identifier required for the handoff; the booking request derives its date and time from the selected schedule, while the server verifies that an active doctor-facility schedule still exists for that exact slot before creating the appointment.

The facility, doctor, and date identify the availability result. Polling refreshes that result in place so a patient can submit while a refresh is pending. The server still validates the selected slot.
