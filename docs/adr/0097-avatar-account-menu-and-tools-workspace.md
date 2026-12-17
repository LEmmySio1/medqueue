# ADR 0097: Centralize account actions and add scoped tools workspaces

**Status:** Accepted

## Context

Administrator and root sidebars mixed the personal **My Profile** destination with operational navigation, while their shared avatar menu exposed only Account Settings and Logout. The portals also lacked a clear, scoped launch point for document, file, and reporting utilities.

## Decision

The shared avatar menu presents **My Profile**, **Account Settings**, and **Logout** in that order. Administrator and root sidebars no longer list My Profile.

Each portal exposes a **Tools** route in its sidebar with the shared crossed-tools glyph. The facility Tools route is available to every operations role (root, administrator, doctor, nurse, and staff), while the root Tools route remains root-only. Every tool destination is nested under its portal's Tools route: facility-administration tools use `/admin/tools/<tool>` and root tools use `/root/tools/<tool>`. The admin router owns the `/admin` basename, so its internal route definitions remain basename-relative. Both portal shells show persistent, accessible breadcrumbs below their top bars. The trail is derived from the current router location, updates on every navigation, uses linked dashboard and Tools ancestors where applicable, and marks the current page with `aria-current`. The facility grid shows only cards matching the signed-in role's route authorization: **Reports** and **File Manager** for every operations role, and **Template Manager** for root and administrators. Root grids prioritize **Reports**, **File Manager**, then **Template Manager**; root-only utilities follow afterward. Reports and File Manager are removed from both sidebars but remain protected at their scoped tool routes; each Reports workspace adds a scope-matched File Manager launch card. Template Manager remains protected at its scoped tool route but is not shown in either sidebar.

The root **Send Mail** workspace uses the same email-safe TipTap editor and theme-independent white, black-text document canvas as Template Manager. Both email composition bodies fill their available workspace width. Root authors may address an approved, sanitized message to any syntactically valid email address; delivery is no longer restricted to active MedQueue accounts. The composer remains root-only and the API continues to reject unsafe markup. A Resend rejection or network failure is treated as unavailable delivery and returned as a retryable `503`; it must not escape as a generic `500`. Operators must configure `RESEND_API_KEY` and an `EMAIL_FROM` address on a verified Resend sender domain.

Tool feedback notices mount their polite live region only when they have content. This preserves asynchronous screen-reader announcements while avoiding empty layout spacing before an action produces feedback.

## Consequences

Personal account actions stay consistently discoverable without competing with clinical and administrative navigation. Tools retain the authorization and scope of their destination routes, and no route introduces cross-facility context for root users.
