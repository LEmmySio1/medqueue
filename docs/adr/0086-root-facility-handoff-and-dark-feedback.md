# ADR 0086: Confirm root facility handoffs and preserve dark feedback semantics

**Status:** Accepted

## Context

The root Facilities directory lets a root user enter a selected facility's administrator portal. That transition changes the active facility context and exposes operational data and mutations. In dark mode, the broad neutral-surface treatment also made semantic alerts and notices appear too similar, reducing the ability to recognize information, success, warning, and danger states at a glance.

## Decision

The root Facilities **Admin Portal** action now opens the shared accessible warning confirmation before it writes facility context or begins the preload. The dialog identifies the selected facility and explicitly instructs the user not to view or alter facility data without a valid request. Cancel, Escape, and backdrop dismissal leave the current root workspace unchanged.

Changing an active facility from the administrator portal similarly requires a warning confirmation before replacing the browser's facility context. The dialog names the facility being left and states that unsaved data will be disregarded. Shared guards in the root and administrator portal shells track the currently mounted edited form, stop same-origin in-portal link navigation, and present the shared warning dialog before discarding changes. When an edited modal form closes, its unmount clears the completed dirty state; browser reloads and tab closes retain the native leave-page safeguard only for still-mounted edited forms. A confirmed internal navigation suppresses it synchronously so users do not receive a duplicate browser prompt.

Shared notices, alerts, and status chips expose a semantic presentation class. Dark theme rules apply distinct, high-contrast blue (info), green (success), amber (warning), and red (danger) foregrounds, borders, and fills after the generic dark-mode surface mapping. Icons and ARIA live roles remain unchanged, so color reinforces rather than replaces semantic feedback.

Dark-mode form controls use a raised input surface and a readable neutral border that remain visibly distinct from cards and the workspace canvas. The dark background palette is lifted 5% toward white as a coordinated set of canvas, surface, raised-control, navigation, and top-bar tokens so their visual hierarchy remains intact. Inputs, textareas, native selects, shared dropdown triggers, and rich-text fields use a further 5% raised surface. Neutral modal buttons share that visible control treatment, while primary, success, danger, information, and warning actions apply their semantic fills and borders even though the modal is portaled outside the portal shell. Utility remapping covers `slate-950` headings as well as the lighter slate text utilities, preventing announcement titles from inheriting a near-black foreground. Alert icon wells preserve each alert's semantic color after generic mapping. The protected notification inbox displays a distinct, text-independent icon derived from the notification's type or resource category, while its dot remains only an unread-state indicator.

## Consequences

The facility switch remains a client-side context handoff only; API authorization continues to decide whether every facility operation is permitted. New shared feedback must use the existing `Notice`, `Alert`, or `StatusChip` controls so dark-mode semantic distinctions stay consistent. Forms should continue to validate and preserve values on submission failure; the portal leave guard only controls a user-initiated exit. Verify both handoff confirmations by canceling and confirming them, test a changed form with a sidebar link and browser reload, then run the focused web build.

Theme changes must keep controls, headings, alert icons, and action buttons readable without relying on hover or focus. New notification types should be mapped to a meaningful inbox icon; unrecognized types use the information icon rather than a missing glyph.
