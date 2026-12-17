# Browser lifecycle, offline shell, and sessions

## Purpose

Record the reviewed ADR-derived contracts for browser lifecycle, offline shell, and sessions. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0009-client-side-logout-disposal.md](../../../docs/adr/0009-client-side-logout-disposal.md)
- [0016-dashboard-session-and-feedback.md](../../../docs/adr/0016-dashboard-session-and-feedback.md)
- [0027-web-service-worker-offline-shell.md](../../../docs/adr/0027-web-service-worker-offline-shell.md)
- [0033-shared-form-controls-and-session-exit.md](../../../docs/adr/0033-shared-form-controls-and-session-exit.md)
- [0039-readable-date-time-presentation.md](../../../docs/adr/0039-readable-date-time-presentation.md)
- [0043-public-route-access-and-shared-ui-modules.md](../../../docs/adr/0043-public-route-access-and-shared-ui-modules.md)
- [0049-public-portal-shell.md](../../../docs/adr/0049-public-portal-shell.md)
- [0050-route-level-code-splitting.md](../../../docs/adr/0050-route-level-code-splitting.md)
- [0064-route-aware-browser-titles.md](../../../docs/adr/0064-route-aware-browser-titles.md)
- [0071-protected-route-return-and-session-expiry.md](../../../docs/adr/0071-protected-route-return-and-session-expiry.md)

## Requirements

### Requirement: Local session disposal and validated return paths

Logout SHALL clear local session and active-facility state even when the server request fails. Protected return paths SHALL be same-origin, exclude account-entry URLs, and be consumed once after sign-in. Session recovery SHALL attempt the supported refresh flow before a failed/expired session is finally disposed.

#### Scenario: Local session disposal and validated return paths

- **WHEN** a protected session cannot be refreshed or a logout request fails
- **THEN** stale credentials/facility context are cleared without accepting an external return URL

### Requirement: Offline shell and controlled releases

The production service worker SHALL cache only same-origin static shell/assets, excluding API requests, non-GET mutations, tokens, patient/directory records, and facility context. A waiting release SHALL require the user's update action and SHALL NOT reload an active clinical form automatically. API availability SHALL use the current minimal health endpoint.

#### Scenario: Offline shell and controlled releases

- **WHEN** a browser loses connectivity while a clinical form is open
- **THEN** the shell can show offline state without caching clinical records or forcing a release reload

### Requirement: Public routes and route presentation

Public pages SHALL use the shared public shell and remain directly renderable with or without a session. Protected code SHALL load lazily after authorization, while the shared route-presentation layer announces navigation, covers chunk waits, and derives accurate titles from current canonical routes. Public 404 recovery SHALL use a browser-root Home link.

#### Scenario: Public routes and route presentation

- **WHEN** a signed-in user opens a public page then navigates to a lazy portal route
- **THEN** public access remains valid and the route transition has accessible feedback and the destination title

### Requirement: Readable display and machine values

Display helpers SHALL preserve date-only calendar values, show clock times in 12-hour notation, and format instants using validated VITE_TIMEZONE with its safe UTC fallback. Requests/controls/persistence SHALL retain machine-readable ISO dates and 24-hour times. API worker calendar and browser display configuration SHALL NOT be conflated.

#### Scenario: Readable display and machine values

- **WHEN** a date-only value or timestamp is displayed
- **THEN** the date-only value is not shifted and the timestamp uses the configured display timezone
