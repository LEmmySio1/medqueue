# ADR 0006: Use facility-scoped operational views and schedule board management

**Status:** Accepted

## Context

Generic resources can expose doctors, nurses, patients, specializations, and schedules unrelated to the active facility. Operational users need a concise view of the selected site rather than a system-wide table.

## Decision

Add facility-scoped directory endpoints for doctors, nurses, patients who have appointments, and specializations with their assigned doctor count. Restrict these views to administrators. Dashboard metrics cover the current calendar week, while the appointment panel lists today's appointments only.

The schedule management view uses the shared facility schedule board. Administrators and staff can create schedule slots only for doctors actively assigned to the selected facility, and doctor filtering remains available.

Schedule reads enforce the same active doctor-facility relationship and return facility context, ensuring each calendar event is rendered under the selected facility and its respective doctor.

The client also applies a facility-id guard when rendering returned rows, complementing the API assignment check and preventing stale or mismatched facility events after a switch.

Doctors, Nurses, and Specializations directory headings use the active facility name, keeping the selected operational context visible while switching facilities.

The Members directory uses a bounded panel and scrollable rows so its header and pagination remain visible without extending the overall page height for larger result sets.
Member pagination uses the shared 20/50/100-row selector and forwards the selected page size to the facility-scoped API.

Schedule creation allocates the non-identity `doctor_schedules.id` under a transaction-scoped PostgreSQL advisory lock so concurrent slot creation cannot omit or collide on the required primary key.

Facility changes reload the selected facility's schedule board, whose cards label the doctor and time range.
The shared dashboard facility switcher uses a fixed loading overlay for a randomized 3–5 second transition, then commits the selected facility and notifies facility-scoped views.
The transition is owned by the sidebar FacilityHeader control so the visible facility switcher and loading state remain synchronized.
Its loading indicator is a circular spinner rather than a square icon, with a subtle teal halo for visibility over the full-view overlay.
Schedule detail dialogs include the doctor specialization and use an elevated teal-accented card treatment for clearer context.
Schedule times are formatted in localized 12-hour AM/PM notation for readability.
The logout loading overlay uses the same circular spinner treatment for consistent transition feedback.
The avatar account popover uses a spacious elevated profile card with a subtle teal gradient, role context, and a soft red hover state for logout rather than a solid destructive fill.
Avatar menu surfaces are fully opaque to maintain legibility over dashboard content.
Admin and patient avatar menus share the same profile card, typography sizing, and action treatment.
Their logout actions remain explicitly transparent across button states with red text and use only a soft adaptive red hover surface.
The patient and admin workspaces share the same avatar-card visual treatment so account actions remain consistent across authenticated roles.
The 404 view uses the dynamic viewport height to keep its message card centered in the usable browser area. It offers Return to Home and conditionally shows Logout for authenticated users, using the shared logout loading overlay.

Logout and session termination use a single `/logout` route. The route clears dashboard session and facility state, performs a full browser reload, and returns to the public `/` home page. Unauthenticated attempts to enter protected routes continue to use `/login`.
An unauthenticated direct visit to `/logout` skips the loading surface and immediately returns to `/`.
Patient booking uses a searchable facility combobox that displays address context for each option before doctor availability is selected.
Its focus, hover, and selected colors use the dashboard teal palette with high-contrast text and soft surfaces.
Facility names use strong dark text while address context uses softer readable text; selected options retain high-contrast teal emphasis.
Option surfaces explicitly use white and text colors to prevent dark theme inheritance from reducing readability.
The option list removes individual borders and uses subtle separator lines only between facilities.
The facility control uses a CSS-drawn chevron that rotates when the popover opens for a consistent visual affordance.

The schedule view presents the active facility name above a full month calendar with concise doctor-only labels; selecting an event opens a details modal with the date/time range and removal remains facility-scoped and confirmation-gated. Schedule creation is launched by the Add Schedule control beside the doctor filter and uses a centered modal form; both controls share the same height.

Calendar events use soft teal content-card styling and compact responsive day cells so schedule labels align with the dashboard design system without appearing as action buttons or forcing unnecessary vertical scrolling.

The optional doctor filter uses an explicit SQL `NULL` for the All Doctors state so the facility query remains valid and unfiltered.

Facility-scoped doctor directory responses remain filtered to doctors assigned to the selected facility, but include all of each doctor's active facility assignments. This preserves local authorization while making multi-facility assignments visible to administrators.

Doctor labels are resolved from the linked person profile to keep schedule listings consistent with member and appointment names.

The schedule form captures its DOM element before the asynchronous create request so successful reset does not rely on a cleared React event target.

## Consequences

The operational dashboard is aligned with the active facility context and does not leak records from another site. A future scheduler enhancement can add schedule editing, deletion, conflict detection, and richer calendar navigation without changing the facility authorization boundary.
Dashboard operational routes use the `/admin` base path, while the public home and sign-in routes remain `/` and `/login`; the client selects the appropriate router base at startup, Vite serves assets from `/` to preserve the public root, and API route prefixes remain unchanged.
The only rendered login URL is `/login`; legacy `/admin/login` is explicitly redirected for unauthenticated users, and authenticated visits to either URL render the 404 view.
Authentication redirects patients to `/patient` and the five operational roles to `/admin`; authenticated visits to `/` also redirect to the role-specific workspace, and unknown roles do not fall through to the admin workspace.
Patient workspaces are exposed at `/patient` only for authenticated patient sessions, using a case-normalized role check; unauthenticated access redirects to `/login` and other authenticated roles receive 404. The dashboard uses a dedicated 404 view for unknown routes and for patient attempts to enter `/admin`; unauthenticated `/admin` and nested `/admin/*` requests are redirected to `/login`.
The 404 card remains centered when mobile browser chrome changes the visible viewport, without altering routing, authentication, API contracts, or database state.
The patient side and its Account Settings route share the patient portal header, avatar menu, and responsive navigation links for Dashboard, Appointments, and Account Settings. `/patient` provides a full-width doctor/facility auto-suggest search that activates at three or more characters with an internal session guard, while booking and appointment management are exposed at the dedicated authenticated `/patient/appointments` route; settings content is centered within a constrained column.
The patient header sits above its secondary navigation so the shared avatar menu remains usable when open. The appointment register uses compact label-only status tabs and presents patient-entered visit context under **Complaints**.
Dashboard source separates shared navigation under `src/components/navigation` and pure search filtering under `src/utils`, with focused Node unit coverage for the three-character suggestion threshold.
Page components are organized under `src/pages/admin` and `src/pages/patient`, route composition is isolated in `src/routes/AppRoutes.tsx`, and the global theme is maintained as `src/styles/theme.scss`.
Browser-safe dashboard configuration is centralized in `src/config/env.ts` and documented in `.env.example`; local `.env` files remain ignored.
Successful login redirects use full browser navigation to `/patient` or `/admin` so the router establishes the matching basename before rendering the destination workspace.
The `/admin` entry guard permits only root, admin, doctor, nurse, and staff roles; other authenticated roles receive 404.
The root `/` route is a public, static MedQueue Flow home page and does not load operational data or require authentication; route normalization keeps it distinct from the `/admin/` dashboard entry.
The dashboard appointment and schedule panels use viewport-aware heights with internal row scrolling to keep the page shell stable.
Upcoming schedule times in the dashboard are formatted in localized 12-hour AM/PM notation.
Upcoming schedule dates are formatted with localized medium date formatting for easier scanning.
Dashboard schedule doctor names are resolved from the linked active user/person profile to match facility schedule views.
The Today’s Appointments panel displays no more than five appointments nearest to the current time and refreshes every minute. Before each refresh, the client aborts the prior request so an older response cannot replace newer facility data.
The patient facility search prompt explicitly states that users can search by facility name or address.
The admin sidebar facility selector reuses the patient selector’s searchable name/address options, teal surfaces, readable option styling, and custom chevron treatment without changing authorization or switching behavior.
Selected values in the sidebar receive explicit light contrast styling so facility names and address context remain legible against the adaptive background.
The closed control and expanded search surface use coordinated translucent teal treatments to visually integrate with the sidebar.
The admin facility context is rendered inline in the header before the avatar menu; the selected value is name-only while a content-sized, right-aligned responsive menu uses a specific facility name/address search prompt, labels each option’s address, and wraps complete address context within the viewport, and patient booking retains address context.
