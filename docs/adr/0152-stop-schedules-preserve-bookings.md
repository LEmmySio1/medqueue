# Stop schedules while preserving bookings

Administrators need to see whether patients already have bookings before stopping published duty. The weekly preset list includes a facility-scoped active booking count. Its confirmation explains preservation of existing bookings and offers cancellation or continuation.

For an individual session the UI loads the existing authorized affected-bookings endpoint before enabling confirmation. If bookings exist, confirmation closes the session to new bookings through the existing close endpoint. An unbooked session follows the existing deletion endpoint, whose database guard protects a booking arriving after the preview. Failures remain visible in the dialog.

Stopping a weekly preset retains today's sessions and history as before. Within the schedule transaction, future unbooked sessions are removed and remaining booked future sessions are marked closed. New publication stops. Bookings and clinical work remain available, while the retained future sessions offer no additional patient slots. Existing schedule and booking locking protects concurrent activity.

This change reuses the booking and closure workflows, requires no migration, and does not cancel patient appointments or send cancellation messages.
