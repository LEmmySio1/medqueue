# ADR 0001: Patient Appointment Workspace

## Status

Accepted

## Decision

The patient appointments workspace uses an appointment-specific heading, a content-sized booking card, and a viewport-constrained desktop shell. Long appointment lists scroll inside their panel instead of creating a document scrollbar.

When a duplicate active schedule is returned by the API, the page displays a warning link and opens the conflicting appointment in the shared centered details-modal pattern. Pending cancellations may omit a reason; confirmed cancellations require one.

Page code is organized by audience: administrator-side views and helpers are under `src/pages/admin`, while patient-side views and helpers are under `src/pages/patient`. Routing and authorization guards remain in `src/routes/routes.tsx` so page modules can be tested and reused without embedding route composition.

The route map is now intentionally thin: public pages, route guards, and the administrator shell are separate modules. Shared facility, avatar-menu, and patient-navigation components live in `src/shared/components`, preventing duplicate implementations across the two portals. Exported page and shared-component APIs document their purpose and usage with JSDoc.

All future dashboard code changes include a Prettier pass on the affected source files before typecheck and build validation.

Account Settings is shared by patient, facility, and root routes and uses the same full-width portal header surface as other dashboard pages. This is presentational only and does not change route access, session behavior, or authorization.

Facility records are page-first rather than modal-first. Root may create a facility from validated Philippine reference data and view any facility; the administrator facility route verifies an active assignment before returning the same operational snapshot. The snapshot includes aggregate, non-patient-identifying metrics and care-team assignments; it does not change appointment or member authorization.

The nurse and staff clinical-intake page uses the shared portal header and a responsive confirmed-patient queue. Each queue card keeps the appointment time, appointed doctor, and whether vitals were previously recorded visible before the shared accessible vitals dialog opens. This is a presentation-only decision; role scope and API authorization remain unchanged.

## Verification

Run the dashboard TypeScript validation and `vite build` from `apps/web`.
