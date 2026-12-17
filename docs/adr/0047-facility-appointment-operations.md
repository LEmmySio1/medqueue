# ADR 0047: Facility Appointment Operations

**Status:** Accepted

## Decision

Appointments use dedicated facility-scoped list and detail endpoints with database-backed search and pagination. Root, admin, doctor, nurse, and staff roles may read authorized facility appointments; root, admin, doctor, and staff may confirm or cancel pending appointments and cancel confirmed appointments with a reason. Cancellation changes status to `cancelled` rather than deleting data. Dashboard lists use 20, 50, or 100 rows per page, and appointment IDs are visible only to root and admin users.

Appointments may be marked as follow-ups at creation time. The API accepts only an optional boolean `isFollowup`, stores `false` when it is omitted, and exposes the flag only in the patient's own appointments and authorized facility views. Confirming a pending appointment atomically records the authenticated operational user in `confirmed_by_id`; the confirmer name is visible only in the authorized facility detail view.

Appointment status is a colored icon with an accessible label; it is not rendered as a chip. Icon-only action controls expose both an accessible name and a hover tooltip.

All listing data columns are sortable except Status and Actions. Pagination selectors share the navigation-button height, chip borders are softened, and dashboard action buttons use solid fills.

Sortable headers retain neutral table-header styling, and status cells pair their colored icon with text.

Appointment lists are separated into API-filtered status panes for pending, confirmed, ongoing, completed, and cancelled records; each pane keeps its own search and pagination state.

Action-column buttons follow semantic usage styling globally: view and edit use neutral or informational treatments, while remove, delete, and cancel use danger red.

Action columns use shared icon-only controls with a custom hover/focus tooltip and accessible name.

Tab panes use a shared role-based tab strip with a teal active indicator, neutral inactive states, visible focus styling, and horizontal overflow support for smaller viewports.

Form controls use shared spacing tokens: text fields and textareas receive balanced insets, while selects use a custom themed chevron with a protected right-side gutter.

The dashboard session guard checks token validity while protected routes remain open. Expired sessions clear local credentials and facility context, preserve the current route for post-login return, and redirect to sign-in; API 401 responses use the same flow.

Password reveal controls are centered within their field wrappers and use a compact soft-teal treatment so the affordance remains clean and discoverable.

The privileged header facility selector is intentionally compact and uses the shared select chevron gutter, soft border, and teal focus ring to keep facility context visible without overpowering navigation.

Facility context selection uses the same native select treatment as every other dashboard dropdown, preserving keyboard navigation and stable values for API requests.

List ergonomics reserve only the content width needed by the final action column and give search controls a 300px desktop baseline, with a fluid mobile fallback.
Desktop listing wrappers suppress internal vertical scrolling and allow non-action cells to wrap so table content remains part of the page flow.

The header renders a single portal-based facility combobox. The prior inline selector is hidden to avoid duplicate controls and account-icon overlap.

The facility selector is placed in the fixed sidebar below navigation, removing it from the account-avatar header area.
The switcher is positioned above the primary navigation links so facility context is established before route selection.
The sidebar reserves additional vertical spacing between the switcher and navigation to preserve hierarchy and scanability.
The dashboard applies a uniform 3px border radius to all component surfaces and controls to keep the visual system consistent.
The sidebar facility selector uses a translucent dark-surface treatment with light text and chevron contrast so it belongs to the navigation context.
An adaptive border separator and padding establish the boundary between facility context and navigation without adding visual noise.

All dropdowns share one modern native select visual standard, avoiding mixed interaction models across the dashboard.

To keep operational tables scannable, action-column controls and pagination selectors/navigation buttons use a compact shared size while preserving visible focus styling.

Appointment detail views use the shared modern modal surface with a structured record header, labeled responsive detail grid, and icon-only dismissal.
The details backdrop is explicitly fixed to the viewport with a high stacking layer so table overflow or positioning cannot constrain it.
The appointment details backdrop is rendered through a document-level portal to avoid transformed dashboard ancestors changing fixed positioning.
The appointment detail panel is centered within that backdrop and uses bounded internal scrolling for short viewports.

## Motion and loading feedback

Route content receives a brief fade/raise transition keyed to the active path and query, while listing requests expose an inline spinner/status message during fetches. CSS honors `prefers-reduced-motion: reduce` by disabling these animations and transitions.

## Compact listing controls

Listing Actions use small text buttons with semantic color and no custom tooltip layer. Data columns remain content-sized by default while checkbox, status, and Actions columns may be constrained for stable alignment. Pagination selectors and previous/next controls share a reduced height and padding to preserve table density.

## Verification

Run `pnpm --filter @medqueue/web build` and `pnpm --filter @medqueue/api build`.
