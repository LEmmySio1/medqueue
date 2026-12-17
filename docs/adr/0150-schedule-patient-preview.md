# Schedule patient preview

The facility schedule calendar previews active patients when a user hovers or focuses a time block. The preview remains visible while the user reads it. Escape dismisses it. Clicking or tapping the block also opens the booking list in its details dialog.

Reuse the affected-appointments endpoint and add patientName to its response. Requests occur on demand and are aborted when the preview changes. Display the patient's name, scheduled time, reference, and status. An empty block displays an explicit empty state. Existing facility assignment and doctor ownership checks continue to apply. Public directory and patient booking availability do not receive patient identities.

The list follows existing active booking rules: pending, confirmed, and ongoing visits, matching facility, calendar date, attending or appointed doctor, and the half-open time block. Duty-only sessions offer no bookings. Cancelled, referred, and completed visits stay outside this operational list.

No database migration is required. This adds visibility to the current scheduling workflow and leaves clinical prioritization and appointment times under the existing workflows.
