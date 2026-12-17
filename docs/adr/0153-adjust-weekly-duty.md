# Adjust weekly duty

Facility managers can edit an existing recurring duty pattern through the existing schedule form. Prefill its days, blocks, booking settings, doctor, and paired nurse. Keep the doctor fixed and require an effective date after today, allowing operational changes to current-day sessions through the existing session workflow.

Use a PATCH endpoint protected by the same roles and facility checks as creation. The original active preset must match both facility and doctor. Under the existing advisory lock, deactivate the old preset, remove unbooked occurrences from the effective date, close retained booked occurrences to new bookings, and create the replacement using shared validation and publication logic. A conflict rolls the transaction back. Earlier published sessions remain available. A repeat submission against the old preset returns a conflict.

Bookings retain their original dates, times, and clinical records. The dialog states this explicitly so managers can handle any necessary patient rescheduling through the existing proposal workflow. No schema migration or automatic movement of patient appointments is introduced.

The route registry mounts PATCH explicitly so weekly edits reach the same authorized handler documented in OpenAPI.
