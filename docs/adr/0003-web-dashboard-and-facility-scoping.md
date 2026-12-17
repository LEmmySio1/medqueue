# ADR 0003: Add a facility-scoped web dashboard and portal API

**Status:** Accepted

## Context

MedQueue needs a separate, task-focused operational interface while patients need a safe public registration and authenticated booking flow. The existing PostgreSQL schema already models organizations, facilities, doctors, doctor-facility assignments, staff-facility assignments, appointments, schedules, and recurring appointment preferences.

## Decision

Maintain `apps/web` as a React, Vite, TypeScript, React Router, and Tailwind-styled application. Use a fixed desktop sidebar and header, respect reduced motion, use 3px control corners, and retain a compact responsive layout.

The same role-filtered sidebar is available on mobile as a drawer opened from the header. It retains the facility slot and signed-in identity without duplicating navigation or facility controls. The drawer has a close button, backdrop and Escape dismissal, contained keyboard focus, and closes on route selection. This changes only web presentation; role guards, facility authorization, API contracts, and database schema stay unchanged.

Expose purpose-built portal endpoints rather than using generic table CRUD for patient workflows:

- Public patient registration always creates the `patient` role.
- The public login form keeps Home navigation above the sign-in card without altering authentication or redirect behavior.
- The public Care Account Registration form places Home navigation above its card, prioritizes full-width credential fields, requires every submitted identity and credential field, provides accessible field-level feedback and password-strength guidance, and links to existing-account sign-in without changing the registration API contract.
- Shared searchable dropdowns size their popups from the trigger and option content within the viewport. The public and patient Care Directory search applies focus treatment to its enclosing control, rather than the text input. Patient booking uses the shared control to show doctor name, specialization, and schedule context; on wide screens the appointments panel matches the booking card height and scrolls its records independently with the portal scrollbar treatment.
- Patients can see and create only their appointments; an optional recurrence value is saved as a recurrence preference.
- Patients can cancel only their own pending or confirmed appointments through a patient-scoped endpoint; cancellation never accepts a facility identifier in place of ownership.
- Facility availability verifies a doctor-facility assignment before an appointment is created.
- Admin overview data requires an active `staff_facilities` assignment for the requested facility.
- The doctor-only Today's Appointments route requires an active `doctor_facilities` assignment. It returns all ongoing, confirmed, and completed appointments for the selected facility on the Philippine local day, regardless of the appointed doctor, ordered ongoing, confirmed, then completed. The response identifies the signed-in doctor's own records so only those cards present Queue In and Complete actions; mutation endpoints continue to enforce doctor ownership. The general facility Today's Appointments register uses the same active appointment statuses and exposes status as a visible column.

Doctor assignments use `doctor_facilities`; admin, nurse, and staff assignments use `staff_facilities`. A facility belongs to an organization, so both relationships establish organizational context without duplicating an organization ID on user records. The initial dashboard query path is supported by composite indexes on appointment facility/date, appointment patient/date, and doctor schedule facility/date.

`GET /api/context/facilities` is the only facility-switcher source for privileged users. It returns active `staff_facilities` rows for admins and active `doctor_facilities` rows for doctors, including address, municipality/city, and province display context. The database now enforces one doctor-to-facility assignment per pair; the existing staff assignment uniqueness constraint provides the equivalent protection for admins.

## Consequences

The admin screen cannot aggregate data outside its selected, assigned facility. Generic admin CRUD remains available for currently authorized operations, but future changes should add resource-level facility checks before exposing it to facility admins. Recurrence currently stores the requested cadence; materializing future occurrences is intentionally deferred until the recurrence policy (end date, exceptions, and conflict rules) is approved.

The registration presentation change needs no API or database rollout: the endpoint continues to enforce all required fields and reject duplicate emails server-side. Verify the web build and manual empty, invalid-email, short-password, successful-registration, Home-link, and existing-account sign-in flows.

The dropdown and booking presentation change does not alter API authorization or availability contracts. Verify responsive popup sizing, the disabled doctor control before facility selection, facility and doctor search, doctor specialization visibility, booking validation, a visible container focus treatment without an input focus ring, matched wide-screen card heights, and the appointment list's independently styled overflow.

The doctor's daily queue is read-only for other doctors' appointments. Its shared searchable Doctor control defaults to the signed-in doctor once per facility load, combines with Status to filter the loaded authorized facility queue, and is followed by a centered icon-only Refresh List action with clear responsive spacing. Verify that the doctor-only route and API reject non-doctor roles, the selected facility must be an active doctor assignment, the complete facility queue follows the documented status order, and actions remain absent for appointments not owned by the signed-in doctor.

Starting a consultation assigns the authenticated doctor to `appointments.attended_doctor_id` while atomically moving a confirmed current-day facility appointment to ongoing. Only that attending doctor may open the doctor-only Patient Consultation route or complete the visit; completed visits expose no actions. The UI uses an accessible icon-only refresh action and presents time with the same visual treatment as the date.
