# ADR 0157: Portal UX consistency pass

**Status:** Accepted

## Context

A rendered review of the public, patient, staff, doctor, and root portals at phone and desktop widths found problems that slowed or confused every role: public account actions were hidden at the end of a scrolling phone menu, the Find Care search field collapsed to zero width on phones, a global rule re-cased every label and button (turning email addresses into `Name.Surname@Example.Test` and help text into Title Case), the essential-storage notice was clipped behind portal sidebars, facility dashboards led with demographic counts instead of the next actions, dashboard appointment rows could not be opened, a first-time patient saw an empty register with no next step, and sign-in told visitors whether an email had an account.

## Decision

- Public layout: Sign In and Register (or My Portal) sit beside the logo at every width; page links scroll separately.
- Find Care search: the query field takes a full row on phones; the scope picker and Search button stack below it.
- `app.css` title-cases only `h1`–`h3` and tabs. Labels and buttons keep their authored sentence case.
- The essential-storage notice is a dismissible floating card at the bottom right. Dismissal remains per tab and informational.
- Facility dashboards show Today’s next actions (and a doctor’s pending decisions) before the demographic metrics. Appointment rows link to the existing appointment details route, and empty panels show their empty message.
- The patient booking hero lists its two informational steps as numbered text, not button-like chips. A patient with no appointments and no filters sees Book an appointment and Find care actions.
- `POST /api/auth/login` returns the same `Invalid email or password.` response for unknown accounts and wrong passwords.
- The browser document title starts as `MedQueue Flow`.
- Development only: when `VITE_API_URL` is a same-origin path such as `/api`, Vite proxies it to `VITE_DEV_API_PROXY_TARGET` (default `http://localhost:3711`) for embedded browsers that block cross-port requests. Production configuration is unchanged.

## Consequences

No API contract, authorization, or schema changes other than the unified sign-in error. Existing routes, guards, and shared controls are reused. Sign-in still verifies a password only for an existing account, so response timing can differ; equalizing it is a separate decision.

## Verification

Each change was checked in the running web app at 375px and 1366px widths with local QA accounts. Run the web unit suite and lint before committing.
