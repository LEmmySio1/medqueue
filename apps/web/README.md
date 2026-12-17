# MedQueue Console

Facility schedule managers can use Edit weekly duty on an active preset. The existing days, time blocks, booking settings, doctor, and paired nurse are prefilled. Choose new weekdays and hours and an Effective from date after today. Saving atomically replaces unbooked sessions from that date; existing booked visits retain their dates and times. Existing days before the effective date remain published. A conflicting replacement leaves the original pattern intact.

Stopping a weekly schedule warns about existing pending, confirmed, and ongoing bookings. Booked future sessions remain available for those patients and close to new bookings. Removing an individual booked session offers Cancel or Continue and keep bookings; continuing closes availability instead of deleting the booked session. The dialog checks bookings before enabling confirmation and reports failures inline.

Root Schedules shows up to three sessions per calendar date. For busier dates, View all sessions opens a searchable day list that respects the doctor and facility filters. Search by doctor, facility, specialty, or displayed time. The list initially shows 20 sessions and supports Show more sessions. Select a session to open its details; closing the details returns to the day list.

## Purpose, portal roles, and scope

The root **Send Mail** tool uses the same email-safe TipTap editor as Template Manager, with a white, black-text authoring canvas that remains stable across portal themes. Both composition bodies fill their available workspace canvases. Root users can send approved, sanitized HTML email to any syntactically valid recipient address; it does not require an active MedQueue account.

Template Manager's email editor places Portal links and Available data menus above its authoring controls. They list only the variables supplied for the selected template and preserve the active editor selection while inserting the selected token at that cursor range; typing updates the saved draft without reloading the active TipTap document, and the root-administration URL still requires confirmation.

`@medqueue/web` is the React/Vite portal for MedQueue Flow. It provides the public experience at `/`, patient self-service at `/patient`, facility-scoped operations at `/admin`, and database-wide root oversight at `/root`. Login and registration are public only for unauthenticated visitors; an active session redirects either route to the user's role-appropriate portal. The root portal includes separate Users, Patients, Clinicians, and Staff directories; root can edit allowlisted personal and account information, change a selected account password through the main Save action, and retire an account through an explicit confirmation flow. Root account editing uses an extra-large responsive workspace with clear identity and override-warning context, shared province, city/municipality, country, and nationality selectors, and client-side validation. Email is locked by default with an inline lock control; a root administrator must enter their current password to unlock it, and the API verifies that password again before accepting an email change.

In **Edit User → Facility Access**, open **Assign Facility** to search or browse available facilities. The list appears beneath the search field, with names in A–Z order and numbers sorted naturally. Names beginning with digits follow letter-led names.

Public routes expose only privacy-safe discovery and account entry points. Patients can access only their own profile and appointments. Administrators, doctors, nurses, and staff work only in facilities authorized by the API; root users have the separate, facility-independent root workspace. Unauthenticated protected visits redirect to `/login` and resume their requested same-origin route after successful sign-in. The login form can remember a trusted device for up to 30 rolling days through a server-managed `HttpOnly` refresh cookie; the browser renews its short-lived bearer JWT before expiry, retries one rejected authenticated JSON request after renewal, and restores a refresh session at startup only when local session state shows a prior sign-in. First-time and signed-out visitors never call `/api/auth/refresh`. Account Settings also offers an explicit no-idle-sign-out option for trusted browsers. A refresh failure or an authenticated API `401` after renewal clears client session state and fully reloads `/login` while retaining the validated protected destination; role mismatches render the normal not-found experience.

Authenticated patients and root users retain the public navigation with a filled **My Portal** link directly after Contact Us. Assigned facility users also receive the link; unassigned facility users see neither **My Portal** nor public Register/Sign In links, because their setup is still pending. Their protected setup landing page is `/admin/pending-account-setup`; it is available only to signed-in, unassigned facility roles. The shared role-to-portal mapping opens `/patient` for patients, `/admin` for facility users, and `/root` for root users; public visitors without a session continue to see Register and Sign In instead. Public links into `/admin` use full-page navigation to initialize the facility router with its `/admin` basename.

Patients can edit their own appointment request only while its status remains **pending**. The patient API validates ownership, the selected active facility/doctor schedule, and scheduling conflicts again for every update; it rejects confirmed and later workflow states. The appointments register keeps follow-up status within the appointment record rather than using a separate list column. Appointment and outcome detail views use the patient portal's existing content frame without adding nested page cards or competing width containers. Their records place the Clinical intake block directly after appointment details, and present the initial-versus-follow-up distinction as visit type rather than appointment status.

Patient, administrator, and root medical-record views use a document-style presentation: protected disclosures remain explicit, but revealed demographics, appointment facts, vital signs, and outcomes render as labeled record rows rather than repeated elevated cards or per-field rules. The shared record-detail grid applies the same treatment in detail modals.

Browser titles and portal breadcrumbs are derived from the declared route presentation map. Dynamic patient, facility, clinician, announcement, consultation, and appointment record routes must have an explicit matching title so valid protected pages never display the not-found title.

Nurses and staff can open `/nursing/todays-appointments`, a same-day clinical intake deck that shows only confirmed, ongoing, and completed appointments in scheduled date/time order. Its responsive queue distinguishes appointments with recorded vitals from those awaiting intake, while keeping the patient, schedule, and appointed-doctor context visible before the vitals form opens. Confirmed and ongoing cards allow vitals entry; completed cards replace that action with an **Outcome** button linking to authorized appointment details. The card action reads **Record vitals** before the first save and **Update Vitals** afterward; the dialog submit action correspondingly reads **Save** or **Update**. Updating opens a warning confirmation that states it will change the patient’s recorded vital signs. It saves the appointment's heart rate, blood pressure, oxygen saturation, temperature, weight, blood glucose, and allergy/sensitivity notes through a role-protected API. Appointment details display these saved values. Light mode removes decorative text shadows while dark-mode styling remains unchanged. Nurse directory rows open `/admin/nurses/:nurseId` or `/root/nurses/:nurseId`; the pages show profile, facility coverage, and available vitals-register context.

The attending doctor can use **Record vitals** or **Update vitals** under **Consultation → Recorded vitals** while the visit is ongoing. This uses the Clinical Intake form and refreshes the displayed values while preserving unsaved consultation notes.

## Architecture

The facility operations pages are split by responsibility: `src/pages/admin/FacilityDirectory.tsx` owns directory lists, while `src/pages/admin/FacilitySchedules.tsx` owns schedule management and its admin-only calendar controls. Each route remains lazy-loaded independently.

React Router composes role guards and lazy route boundaries. Portal pages live in `src/pages`, reusable layouts and controls live in `src/shared`, and `src/api.ts` is the single browser API boundary. Tailwind utilities and `src/app.css` provide the clinical design tokens and accessible global primitives; the API independently authorizes every request.

Data tables retain their headers while requests are pending and use the shared `TableSkeletonRows` control for animated placeholder rows. The control exposes one concise loading announcement, hides decorative placeholders from assistive technology, and keeps table layout stable without changing empty or error states.

Administrator and root directory/list pages use the shared `RefreshListButton`, which pairs a standard circular-arrow icon with fixed visible Refresh text. It preserves current filters and pagination; only the icon rotates while the active list request is pending.

When a populated root or administrator list refreshes, `ListLoadingOverlay` covers the retained rows until its request succeeds or fails. Empty first loads continue to use table skeletons, so refresh feedback does not cause list contents to disappear.

Shared `PageActions` controls use a consistent 2.5rem minimum height. Text inputs, selects, date fields, and action buttons inside the control bar use non-label wrapper text with explicit accessible names; native labels remain reserved for checkbox and radio controls. The search or filter group uses the available standalone-bar width while compact actions retain their natural width, so controls continue to distribute correctly when portal page headers are hidden.

Page filters open with the search field and options visible. **Visit Type** in the facility appointment register opens above its trigger when there is more room there. Controls wrap onto another row when the available width is limited. The register’s **Today’s Appointments** tab shows all appointments scheduled for the current Philippine date at the selected facility, subject to search, visit type, and role access.

## Setup and environment alignment

From the repository root, run `pnpm install`, then copy `apps/web/.env.example` to `apps/web/.env`. The default development portal runs at `http://localhost:3710`; set `VITE_API_URL=http://localhost:3711/api` when the API runs with `PORT=3711` and `CORS_ORIGIN=http://localhost:3710`. Vite fails rather than silently switching ports when `3710` is already occupied, preventing a collision with the API. `apps/web/.env.prod` is the checked-in public production profile loaded by both `pnpm --filter @medqueue/web build` and `pnpm --filter @medqueue/web build:prod`; both select Vite's `prod` mode and target `https://api-medqueue.napps.fyi/api`. The Vite configuration pins its environment directory to this workspace, so launching either configured build from another working directory still selects this profile. Set `VITE_TIMEZONE` to an IANA timezone for timestamp display; absent or invalid values safely use `Asia/Manila`. Do not place secrets in Vite variables: all `VITE_*` values are exposed to the browser bundle.

## Common commands

| Command                                  | Purpose                                                             |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `pnpm --filter @medqueue/web dev`        | Start the Vite development portal.                                  |
| `pnpm --filter @medqueue/web build`      | Type-check and build with the checked-in public production profile. |
| `pnpm --filter @medqueue/web build:prod` | Alias for the checked-in public production profile.                 |
| `pnpm --filter @medqueue/web lint`       | Run the workspace linter.                                           |
| `pnpm format:check`                      | Check repository-maintained source formatting.                      |

## Contributor principles

- Keep API calls in `src/api.ts`, route guards in `src/routes`, pages in their portal folders, and shared controls in `src/shared`.
- Keep protected-route behavior, sidebar navigation, and API authorization aligned. Never use active-facility context in the root workspace.
- Preserve keyboard access, visible focus, inline validation/feedback, responsive layouts, and reduced-motion behavior.
- Use shared UI controls and the existing clinical teal/mint design tokens before creating new patterns. Format changed files and run the web build.
- Document every exported web source symbol with JSDoc that states its purpose, explains each parameter or property when applicable, and includes a realistic usage example.

## Security and privacy

Treat browser data as untrusted and never rely on UI checks for authorization. Do not put JWTs, secrets, real patient data, or protected API responses in source control, logs, analytics, or client-side caches. Fetch private avatar media through its authenticated API route and display only data appropriate to the active portal scope.

## Root workspace

The public and patient **Our Network** pages share an accessible, debounced search field for active facilities. It matches the facility name, address, city or province, and available specializations without exposing clinician identities or operational records. Patient city prioritization and the existing booking handoff remain intact.

The root-only workspace lives under `/root` and is lazy-loaded independently from the facility-scoped admin workspace. Its pages are implemented in `src/pages/root`, use the shared avatar menu, and call only root-protected database-wide endpoints. Root users land on `/root`; every `/root/*` route returns the normal not-found experience for other authenticated roles. The root sidebar places **Organizations** before **Facilities**. The Organizations workspace lists each organization and its facility total, and its accessible extra-large Add Organization dialog captures the organization type and structured contact address: province, municipality or city, barangay, address line 1, and optional address line 2. The root Facility Management workspace uses **Facilities** and **Facility Types** tabs, preserving `/root/facilities/types` for direct access; the type catalog displays every type's description and the number of facilities using it, and opens an accessible creation dialog from Add New Type with a required name and optional 255-character facility-description textarea. Root Clinicians groups Doctors and Nurses only, with Specializations retained as its own navigation destination. The administrator Clinicians destination uses the same Doctors and Nurses tabs within the active facility scope. Selecting a facility row’s Admin Portal action first opens a warning confirmation that names the facility and reminds the root user not to access or alter its data without a valid request. After confirmation, the target workspace preloads and the shared accessible preloader remains visible for approximately three to five seconds before redirecting with its validated facility context. In the administrator portal, changing the selected facility first confirms that the user is leaving the named facility and that unsaved data will be discarded.

The public not-found page is framed by `PublicPortalLayout`, so its header, account action, connected-care footer, and open responsive two-column content follow the rest of the public portal. Unknown and role-mismatched routes render this page while retaining the requested URL; its only action uses a public-root browser navigation to `/`, so it also works from the `/admin` router base regardless of an active session or role. Protected routes still redirect unauthenticated visitors to `/login`. Administrator and root loading, facility-switching, and portal-opening transitions use the shared lightly translucent overlay; its spinner has no white container and its labels never use text, box, or filter shadows in either theme. No API or migration rollout is required.

Admin mutation forms (password, members, schedules, and staff appointments) disable fields and submit controls during requests. Successful create/password submissions reset inputs; failures preserve values and display an error. Search/filter forms are exempt. No API or database migration is needed.

Signed-in patient, administrator, and root portals provide a server-backed light/dark appearance choice. The browser applies the saved preference after login and the API stores it only against the authenticated user; it does not use active-facility context. Public routes always force the light, clean clinical theme and restore the saved preference when the user returns to a signed-in portal. Theme definitions live in `src/shared/scss/themes/light.scss` and `src/shared/scss/themes/dark.scss`. Both portal themes provide a slim, high-contrast scrollbar treatment for internal scrolling regions. Light mode removes decorative text shadows to keep the clinical interface crisp. In light mode, the notification bell matches the avatar menu trigger’s compact mint surface, border, hover, and raised-state treatment. Dark mode uses a near-black workspace canvas (`#171c22`) with content components one subtle 5%-brightness step above it (`#1a2027`), raised controls (`#222b34`), and component borders 10% darker than the raised surface (`#1f272f`), plus a further 10%-darker administrator/root navigation background (`#0c1218`) and a deeper signed-in sidebar footer (`#080d12`). The shared administrator/root top bar uses a further 10%-darker clinical teal (`#073735`); its sidebar toggle uses an adaptive darker teal surface, hover border, and mint focus ring. The dark administrator shell omits the sidebar, top-bar, and facility-context dividers without changing light mode, and shares the root portal’s logo presentation. The account menu shares the sidebar background, and logout uses muted rose text. Dashboard metric accents plus photo-placeholder and avatar-fallback colors remain semantic rather than becoming neutral. Shared button styles use teal for primary actions, a neutral outline for secondary actions, and a red outline for destructive actions that open a confirmation. The destructive confirmation uses a solid red button. Dark mode applies semantic fills only to explicit base colors. Shared rules apply that palette to all lazy-loaded admin/root pages, nested content, dialogs, dropdowns, tables, forms, feedback surfaces, and both persistent and mobile-drawer sidebars. The profile-photo uploader remains private and supports drag-and-drop, device browsing, square cropping, and a live preview. The Application files support card appears directly beneath that uploader.

Shared admin and root dialogs use a compact-radius clinical record surface. Detail fields use the shared teal-accented record grid, and the member editor presents account context before identity fields; this is presentation-only and does not alter API scope or authorization. The shared portal guard marks a page dirty after a field change in any rendered form, asks before internal navigation, and activates the browser’s native leave-page protection for reloads or tab closes. A confirmed internal navigation bypasses that native protection synchronously, so the shared dialog is the only warning shown; canceling keeps the page intact.

Directory and appointment edits are confirmation-first: the dialog explicitly identifies the record before a focused form opens. Root can edit doctor, nurse, patient, and facility identity details and reschedule pending appointments; facility administrators can edit member identity details and authorized staff can reschedule facility pending appointments. The UI never treats an edit as an appointment status transition. Doctor detail pages show four activity metrics after the profile header and a searchable, paginated attended-patient list ordered by latest appointment; admin remains facility-scoped while root remains network-wide.

The staff Create Appointment card stays at its natural content height beside the independently sized appointments panel.

The operational sidebar has the same header-left toggle as the root workspace. On desktop it collapses to icon-only navigation, hiding facility and passive account context while preserving labels as link titles; on smaller screens it becomes a focus-trapped drawer opened from that control. The drawer reuses the authorized links and facility context, and closes after navigation, with Escape, the backdrop, or its Close button.

Admin and root workspace shells share a compact frosted header. Printing preserves page content without the navigation or account chrome. No API or database rollout is required.

Admin and root workspace shells occupy the dynamic viewport. Their right-side `portal-page` is the only vertical scrolling region, so the dashboard chrome and the browser document remain stationary during portal navigation; print returns the shell to normal document flow.

The sidebar retains the current signed-in user's authorized facility snapshot during in-app navigation, so its facility context stays in place while a background refresh confirms the assignment list. Unchanged facility refreshes do not emit a facility-change event, avoiding unnecessary dashboard reloads. This is browser-session-only UI state: server authorization remains the source of truth, and no API or database rollout is required.

The admin and root sidebar identity blocks load the signed-in user's private profile photo through the authenticated avatar endpoint. Table photo columns likewise provide the active token to the shared avatar renderer; the header account menu intentionally remains an initials-only control.

Shared operational dashboard panels measure their remaining desktop viewport space, reserve 20px below page padding, and scroll rows internally; narrow layouts retain normal page flow. This includes administrator, doctor, nurse, and staff dashboard panels.

The administrator overview keeps refresh feedback inside the Today’s Appointments panel: an accessible circular spinner appears at the right of its title while data is loading, without a separate facility-activity message. No API or database rollout is required.

## Documentation

Shared modal, pagination, icon, return, and support actions use direct filled semantic classes. This preserves the same readable foreground/background treatment in light and dark admin/root pages, table cells, and dialogs.

Shared dropdown triggers, popup search and option states, both tab variants, page-action surfaces, and pagination inputs have explicit light and dark theme tokens. Dropdowns retain their input-like appearance while workflow actions remain filled, including inside modal footers and table cells.

Dashboard links, calendar navigation, refresh controls, file actions, consultation actions, and root appointment controls also declare their filled semantic class directly. New portal actions must follow the same approach rather than using a white background with a colored outline.

The same rule applies to shared patient-record actions and Template Manager controls, including actions rendered inside dialogs. Editor toolbar toggles and form inputs remain neutral controls rather than being styled as workflow actions.

Modal, account-menu, and notification-inbox surfaces now declare their panel, trigger, hover, focus, and row treatments for both themes. Shared alerts and notices retain their semantic feedback fills with theme-appropriate elevation.

Closing a portal notice or emergency calls the protected acknowledgement endpoint instead of writing a session-only browser flag. The alert list is user-scoped, so read alerts stay hidden after reload and in later sessions without hiding them for other authorized users.

- [Contributor guidance](AGENTS.md) covers route, component, authorization, and accessibility rules.
- [ADR 0001](docs/adr/0001-appointment-workspace.md) records the patient appointment workspace and source organization.
- [ADR 0002](docs/adr/0002-dashboard-documentation-baseline.md) records this dashboard documentation baseline.

## Reports

The facility-admin Tools workspace exposes reports at `/admin/tools/reports`, while the root Tools workspace exposes database-wide reports at `/root/tools/reports`. The facility reports page is available to root, administrator, doctor, nurse, and staff users and generates authenticated, facility-scoped PDF exports. Appointment exports default to all statuses and can be narrowed with the shared status dropdown; patient exports contain only patients with visits at the active authorized facility. Doctors see appointment, patient, medical-record, and medical-certificate cards. Nurses and staff see appointment, medical-record, and medical-certificate cards. Root and administrators retain the full facility report library. Root reports generate database-wide patient, appointment, metric, directory, facility, schedule, and selected-patient medical exports without using facility context. Report-card accent bars retain their light-mode semantic colors in dark mode for both portals. The browser requests each PDF through `src/api.ts`; the API applies the role and scope check again and sends the response with private, no-store caching.

## Source layout

Page implementations are split by workspace: administrator-side pages live in `src/pages/admin`, and patient-side pages live in `src/pages/patient`. Public pages live in `src/pages/public`; route guards/constants live in `src/routes`; and the administrator shell lives in `src/shared`. Shared UI is under `src/shared/components` (the intentional shared-component namespace), while utility and configuration code remains in `src/utils` and `src/config`. `src/routes/routes.tsx` is limited to route composition; browser/API calls remain in `src/api.ts`. Public exports and reusable components include JSDoc descriptions with examples.

`@medqueue/web` is the operational React/Vite console for MedQueue Flow. It uses React Router and build-time Tailwind CSS utilities and runs on port 5174.

Admin and patient display surfaces share `src/utils/dateTime.ts` for `YYYY-MM-DD` calendar dates and 12-hour AM/PM times, including appointment lists/details, schedule cards/dialogs, booking choices, announcement timestamps, and operational search results. Date-only values retain their source day without timezone conversion; timestamps such as member-added dates, files, and template revisions use `VITE_TIMEZONE`, which defaults safely to `Asia/Manila`. Forms and API requests keep their original ISO-date and 24-hour values.

Pages and the administrator shell are lazy-loaded at route boundaries. The initial bundle retains routing, session checks, and shared foundations; each visited page downloads its own code after its route and role guard match. A full-viewport accessible loading message covers the short code-loading interval. No API or database change is involved. The production entry JavaScript measured 245.74 kB (78.57 kB gzip) after this split, down from approximately 371 kB (106 kB gzip) before it.

Doctor names displayed in appointment, availability, and directory views remain available through the API’s stable name fields, even though doctor identity is now stored in the linked person profile rather than duplicate doctor-table name columns.

## Run

```powershell
pnpm --filter @medqueue/web dev
```

After dashboard code changes, format the affected source files with Prettier before running the TypeScript check and production build.

Tailwind CSS provides layout, custom presentation, and interaction states through utility classes, while `src/app.css` holds the existing ink, clinical teal, mint, and semantic status palette plus shared base primitives. CSS/SCSS modules and the legacy `src/styles` layer are not used. New UI should feel medical, modern, precise, and calm, with clearly readable text and icons.

`CareDirectorySearch` handles doctor/facility Find Care on the public `/find-care` and patient portal pages. The public view uses `/public/directory/search` with a privacy-safe response allowlist and requires at least three characters; the patient path uses `/directory/search` and permits an empty keyword to list available doctors, specializations, or facilities in the selected category. Both routes find doctors by full name, partial name, or specialization, and facility results include active facilities with or without active clinicians. Facility result cards include the facility type name resolved by the API from its `facility_type_id`. The facility-scoped Admin Search page gives doctors Patients and Appointments, while administrators also receive Doctors. Its responsive cards include profile photos when available; the Root Search page defaults to Patients and also offers Doctors, Facilities, Appointments, Nurses, and Users through database-wide root routes. Search detail dialogs use a shared clinical record grid with directory scope and record identifiers, while preserving the existing authorization and privacy boundaries. `PatientDashboardLayout` shares the patient header, navigation, account menu, and sign-out overlay across patient pages.

The patient booking form prompts for the first missing selection when a request is submitted. After selecting a facility and doctor, the patient must choose an available appointment time before the form sends the request.

The root dashboard presents database-wide metrics, an appointment-status chart, and an always-visible, content-sized Specializations card; the card has no expand/collapse control and does not use facility context. Its specialization volume bars retain a distinct clinical-teal fill and darker teal track in dark mode so relative doctor coverage remains readable. The root Specializations directory places its Add Specialization action immediately before the search textbox; it opens the shared accessible modal with a clearly aligned required name and optional description, field guidance, and a description character count. A successful root-only API request closes the dialog and refreshes the listing. Below the appointment chart, a root-only logarithmic Chart.js trend compares appointment volume for the five busiest facilities across the current month and six preceding calendar months; its panel is capped at the Specializations card height.

Operational Search offers appointment, patient, doctor, specialization, nurse, and staff categories according to the signed-in role. The administrator-only Specializations category returns doctors assigned to the active facility whose specialization matches the query; root has the equivalent database-wide category. Suggestions begin at three characters, Enter or the Search button submits, selecting a suggestion submits its exact search value, and every result opens an accessible detail dialog. It clears stale results when the facility changes, shows inline request errors and empty states, and sends the selected facility ID for server-side authorization.
For appointment searches, the patient name is the primary suggestion, result link, and dialog title. The reference code appears as secondary result context and a labeled dialog detail; selecting a suggestion still submits its exact reference code when available. The appointment query is filtered by the authorized active facility on the server.
Changing the operational search category preserves the keyword in the textbox while clearing old-category suggestions, results, and pending requests. Patient Find Care keeps the same keyword when switching between Doctors and Facilities; stale responses are discarded before they can show under the new scope. No API or database contract changes are required.

Patient Find Care remains a separate doctor/facility search and never receives operational appointment or patient results. Its Specializations category returns doctors whose specialization matches the query, while Doctors continues to search names and specialties together.

Patient navigation names its care-search home **Find Care** and uses the search icon. Find Care defaults to the thumbnail/card result display with that control first; signed-in patient cards include **Book now**, which carries the selected directory identifiers into the patient booking modal. Facility results preselect the facility. Doctor and specialization results are shown for an assigned facility and preselect both the facility and doctor fields; patients then choose an available schedule, whose primary label is its localized date and 12-hour time and which supplies those request values without separate form inputs. The appointments page keeps the booking form in the shared accessible modal, displays a full-width bounded appointment register with pagination, and keeps follow-up labeling visible. Facility and root appointment registers also expose follow-up visits without changing their authorization scope.

Copy `apps/web/.env.example` to `.env` for local configuration. Supported variables include the API URL, Vite port, app name, logout delay, and patient search minimum length. Real `.env` files are ignored and must not be committed. The dashboard keeps its short-lived access token in memory only and restores a session through the HttpOnly refresh cookie; it removes any legacy `medqueue_dashboard_session` entry from `localStorage`. Per-tab return paths and facility selections remain in `sessionStorage`. Logout and expiry always clear the in-memory token and the local active-facility selection, even if the API confirmation fails.

## Offline behavior

Production builds generate a same-origin service worker with a revisioned precache of the application shell and all emitted route chunks. After one successful online installation, users can reopen route shells offline; live clinical information and all changes remain unavailable and the portal shows an explicit offline notice. Signed-in portals alone show a shared, unobtrusive status pill: it verifies the API root and reports **API online** only after that check succeeds, then dismisses after five seconds; it reports an unavailable API separately from a browser-offline state. API requests, authorization-bearing requests, private/no-store responses, managed files, reports, avatars, and mutations are never cached. A waiting release appears as a compact, user-controlled **New version available** action rather than refreshing an active clinical form. In Account Settings, the support-only **Refresh application files** action removes only the MedQueue worker/cache namespace and reloads without clearing session storage.

Production hosting must use HTTPS (except localhost), rewrite portal deep links to `index.html` while excluding `/api/`, static assets, and the worker, revalidate HTML and `service-worker.js`, and serve hashed `/assets/` files as immutable. The API origin configured by `VITE_API_URL` remains live-only and must stay aligned with CORS/CSP configuration. The production Docker image invokes `build:prod` and defaults its build-time API URL to `https://api-medqueue.napps.fyi/api`; override it only with another reviewed HTTPS API origin and update the matching CSP and CORS settings together.

## Content Security Policy

The production portal is served by the reviewed Nginx image in `apps/web/Dockerfile`; it applies the same CSP to navigation and offline fallback responses. Set `CSP_API_ORIGIN` to the exact HTTPS origin derived from `VITE_API_URL` (for example, `https://api.medqueue.example`, without `/api`), set `CSP_REPORT_URI` to an approved HTTPS report endpoint, and keep API `CORS_ORIGIN` aligned with the portal origin. The image starts with `CSP_HEADER_NAME=Content-Security-Policy-Report-Only`; collect only directive, blocked origin/path, and deployment metadata in that privacy-safe report sink while exercising every portal, upload, file, report, font, offline, and worker flow. Never include request bodies, authorization headers, or patient identifiers. After review, change only `CSP_HEADER_NAME` to `Content-Security-Policy`. `CSP_UPGRADE_INSECURE_REQUESTS` defaults to `upgrade-insecure-requests` for deployed HTTPS environments. The repository-root local Compose stack is the narrowly scoped exception: it permits `http://localhost` origins, disables that upgrade directive, and returns `204` for local CSP reports without forwarding them. The policy permits the Cloudflare Web Analytics beacon from `https://static.cloudflareinsights.com`, Google Fonts, `blob:`/`data:` images, same-origin workers, one configured API origin, and same-origin frames only; changes to third-party origins require security review and an ADR update. The isolated `/email-editor.html` document is the sole frame with `style-src 'unsafe-inline'`, which supports standards-compliant email CSS without relaxing portal pages. Its same-origin upload messages retain the generated request identifier before the asynchronous upload begins, so each result resolves the corresponding editor request. A Windows Nginx vhost that serves a public tunnel must mirror this policy: portal pages use `frame-src 'self'` with `X-Frame-Options: DENY`, while only `/email-editor.html` overrides them with `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`. During local development, Vite emits the same strict style policy in report-only mode by default; set `VITE_LOCAL_CSP_MODE=enforce` and restart `pnpm dev` to block violations while testing a route.

The worker is production-enabled by default. To test it during `pnpm dev`, set `VITE_ENABLE_SERVICE_WORKER=true` in `apps/web/.env`; Vite then serves a no-cache development worker that precaches the shell and caches only safe same-origin static requests after first use. This can interfere with HMR, so use the Account Settings **Refresh application files** action or browser DevTools to clear it before normal development. For release verification, prefer `pnpm --filter @medqueue/web build` followed by `pnpm --filter @medqueue/web exec vite preview`, then inspect Application > Service Workers in browser DevTools.

## Key routes

| Route                                                                    | Audience        | Purpose                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/login`                                                                 | All users       | Public-portal sign-in with a responsive care-context panel, password reveal control, and API-backed login.                                                                                                                                                                                                                                                 |
| `/register`                                                              | Public          | Creates a patient account through an open, responsive public-portal form with inline validation and password guidance; password requirements open from a light-teal question-mark control beside Password Strength. Its shared compact Human verification field appears beside Date of birth on wider screens and includes a high-contrast refresh action. |
| `/find-care`                                                             | Public          | Privacy-safe active doctor and facility directory search.                                                                                                                                                                                                                                                                                                  |
| `/my-care`                                                               | Patient         | Appointment calendar/list and booking, including optional recurrence preference.                                                                                                                                                                                                                                                                           |
| `/`                                                                      | Admin           | Facility-scoped day statistics and recent appointments/schedules.                                                                                                                                                                                                                                                                                          |
| `/members`                                                               | Root and admin  | Create, edit, search, and remove doctors, nurses, staff/receptionists, and administrators from the active facility.                                                                                                                                                                                                                                        |
| `/doctors`, `/nurses`, `/patients`, `/specializations`                   | Admin           | Active-facility operational directories.                                                                                                                                                                                                                                                                                                                   |
| `/schedules`                                                             | Admin and staff | Filterable facility schedule list and slot creation.                                                                                                                                                                                                                                                                                                       |
| `/appointments`, `/patients`, `/users`, `/specializations`, `/schedules` | Admin           | Searchable, paginated operational lists.                                                                                                                                                                                                                                                                                                                   |

Operational directory and appointment-table views use consistent searchable, paginated tables; the doctor's Today's Appointments card deck is an unpaginated exception. Facility selection uses native searchable-ready select semantics; for large facility lists the API can later add typeahead filtering without changing the booking contract.

Public pages introduce the connected-care direction: a cross-institution provider directory, referral coordination between care levels, and authorized visibility of network appointment capacity. This copy does not change public access, facility authorization, or imply that every objective is already implemented.
The public `/explore` route is linked from Home’s **Explore Capabilities** button. It uses decorative CSS scroll-timeline parallax layers, with a static fallback and no motion when reduced motion is preferred, to explain available Find Care, appointment, and facility-operation workflows. It clearly labels referrals and network-wide capacity as planned direction, makes no API request, and exposes no protected data.

`PublicPortalLayout` owns the responsive main navigation, Home-derived MedQueue Flow header, account action, and connected-care footer for every public page, including Login. Its compact sticky header uses a distinct active-navigation pill and its footer becomes a responsive information-and-link grid. The navigation provides Home, Find Care, Explore, About Us, and Contact Us; Register and Sign In appear only for visitors without an active session. The footer provides Privacy, User Agreement, and Contact Us. Public screens use calm mint feature panels, spacious rounded surfaces, and restrained teal shadows for a coherent modern clinical experience without reducing contrast or keyboard focus visibility. Home calls to action retain filled clinical surfaces, using a medium teal primary action rather than a dark neutral fill; an authenticated visitor sees a role-appropriate Go To Portal action instead of Sign In. Explore likewise hides account-creation and sign-in actions for authenticated visitors, keeping only its workspace handoff. About Us explains the project’s care-coordination purpose and authorization boundaries. Contact Us posts a minimal name, email, subject, and message to the API; it places Human verification after Message, warns visitors not to submit health or account data, and only reports delivery status. Login and registration share a responsive two-column public-portal composition: care context on the left and the focused account form on the right. Login preserves the existing role-aware browser redirects and disables repeat submission while authentication is pending. The public Care Account Registration form gives email and password full-width rows ahead of identity fields. It requires an email address, password, first name, last name, and date of birth; shows accessible per-field validation and live password-strength checks; and offers existing-account sign-in. Registration remains public and creates only a patient account.

The shared searchable dropdown opens to at least its trigger width and expands to readable option content without exceeding the viewport. Patient booking uses it for the facility and available-doctor fields; both the facility dropdown and network cards include only facilities with an active assigned doctor, while the doctor control is populated from those assignments independently of schedule availability. Each doctor option shows the doctor name and specialization, and the schedule control makes availability explicit. The doctor control remains disabled until a facility is selected. The appointment page title is **Appointments**, and its booking card remains content-sized beside the independently sized appointment list.

The facility control is rendered in the fixed sidebar for root, admin, doctor, staff, and nurse roles. Root can switch among every active facility; administrators and doctors can switch only among active assignments. Staff and nurses see their assigned facility as read-only. Patients do not see a facility control. The sidebar switcher displays a fixed full-view loading overlay with a circular spinner for a randomized 3–5 seconds before the new facility context is applied.
The admin sidebar facility selector reuses the patient booking combobox visual language: searchable facility name/address options, teal focus states, soft surfaces, readable options, and a custom chevron treatment while retaining role-scoped assignments.
Sidebar-specific contrast styling keeps the selected facility name, address, and chevron readable against the adaptive dark sidebar background.
The control and expanded menu also use coordinated translucent teal surfaces and borders so the selector visually belongs to the sidebar rather than the page content.
The admin facility switcher is displayed inline in the header immediately before the avatar menu. Its selected field stays compact with the facility name, while the expanded menu uses the “Search Facilities By Name Or Address” prompt, labels each option’s complete address, sizes from the longest option, aligns to the selector’s right edge within the viewport, and wraps address context; patient booking continues to show address context. Incomplete API address values are displayed as “Address Unavailable” and never prevent the selector from rendering.

Root inherits administrator dashboard routes. Logout uses the shared `/logout` route: it clears the dashboard session and active-facility state, reloads the browser, and returns to the public home page `/`, including when API confirmation is unavailable. Its blocking preloader uses the shared circular spinner treatment. Session expiry follows the same `/logout` route; unauthenticated access to protected pages still redirects to `/login`.
Direct visits to `/logout` without an authenticated session are immediately redirected to the public home page.

Root, administrators, and doctors can view the Patients directory for the selected authorized facility. It shows only patients with a current or historical appointment there; patients are accounts rather than facility members.

Dashboard operational routes are served under the `/admin` base path, while the public home and sign-in pages remain available at `/` and `/login`; built assets use the root asset base so the server does not redirect the public home into `/admin`. The dashboard home is a Daily Operations view: its cards summarize today’s appointments, while the two operational panels render up to five of today’s appointments closest to the current time and the next eight scheduled doctor sessions for the selected facility. Upcoming schedules resolve the doctor’s linked person profile for reliable names, use readable localized dates, and use 12-hour AM/PM formatting. The appointments panel refreshes every minute; each refresh aborts the previous in-flight request so stale responses cannot overwrite newer data. These panels adapt to the viewport height and scroll internally so their contents do not force unnecessary page scrolling.
Non-dashboard administrator and root pages reuse the Daily Operations header surface: a bordered white card with compact operational context, a clear title, and supporting copy or controls. The shared Account Settings page uses this same full-width header in patient, facility, and root portals. Both portal sidebars reserve a scrollable main-navigation region so longer role-specific menus remain usable without covering the signed-in account panel; the scrollbars use the portal teal treatment and remain native-browser accessible.

Root users manage the network facility register at `/root/facilities`, including creation through a validated Philippine province, city or municipality, and barangay flow. Facility View opens a dedicated record page; root uses `/root/facilities/:facilityId` while authorized administrators use `/admin/facilities/:facilityId`. The record presents facility details, appointment and staffing metrics, the current-year completed-appointment trend, and assigned admins, doctors, nurses, and staff. Root-only creation and administrative viewing remain separately authorized by the API.
The only rendered login page is `/login`. Legacy `/admin/login` visits are explicitly redirected to `/login`; `/login` remains a direct public page even when a session exists.
After authentication, patient sessions always go to `/patient`; root, admin, doctor, nurse, and staff sessions always go to `/admin`. These successful-login redirects intentionally perform a browser navigation/reload so the correct router basename is initialized. Other roles are not routed into the admin workspace. The public Home route `/` remains available to authenticated visitors and presents a role-aware Go To Portal action; `/login`, `/register`, and `/explore` also remain directly accessible public pages.

Shared notices, loading states, confirmation dialogs, and icon actions live in focused modules in `src/shared/components`; the former catch-all `src/ui.tsx` module is intentionally absent. This organization changes no runtime behavior, API contract, authorization rule, or migration.

The patient side is available at `/patient` and is restricted to authenticated patient sessions (the role check is case-normalized). It provides a modern appointment request form with a searchable custom facility combobox showing address and city, using explicit white option surfaces, readable dark facility names, softer address text, teal selected states, CSS-chevron states, and clean separator lines between options that match the dashboard theme. It also provides status tabs and cancellation actions for pending or confirmed visits, plus the patient account settings route at `/patient/account-settings`. Unauthenticated access redirects to `/login`; authenticated non-patient roles receive 404. Unknown routes render the dashboard 404 page. Unauthenticated access to `/admin` or any nested `/admin/*` route redirects to `/login`, while authenticated patients attempting to enter `/admin` receive the 404 page.
Patient, facility, and root routes recheck their session when a backgrounded tab becomes visible, regains focus, or is restored from browser history. If its token disappeared or expired, local state is cleared and the browser replaces the protected page with `/login` instead of rendering stale portal content.
The configured idle timeout is enforced globally across both dashboard workspaces, not only while Account Settings is open. The saved idle timeout controls client-side inactivity logout; without a saved preference, the dashboard derives the default from the current JWT lifetime, while `JWT_EXPIRES_IN` remains the server-side maximum session lifetime.
The patient side avatar is an interactive menu trigger; it opens Account Settings and Logout actions instead of navigating directly to Account Settings.
The patient home search provides an adaptive, fixed-height, softly elevated input-group scope dropdown for Doctors or Facilities. Patients can explicitly submit an empty keyword with Enter or the Search button to list all available results in the selected scope, or enter a keyword to filter it. The public Find Care page continues to require at least three characters. A dedicated responsive search surface controls spacing, shadow, focus elevation, and mobile scope sizing. The scope control uses a CSS chevron that aligns and rotates with its open state, with readable, scrollable option states.
Pressing Enter with a valid query now renders a Search Results section below the search control using the active Doctor or Facility scope.
The submitted results section uses the shared circular `LoadingState` with a “Loading...” label while the database request is pending and removes it when the request completes.
Search results use adaptive, borderless rows with clean separators, readable detail hierarchy, and subtle hover feedback for easier scanning. Detail labels such as Specialization, Facilities, Address, and Specializations use emphasized teal text so each value is easy to scan. Doctor rows label specialization and assigned facilities; facility rows label the full address and available specializations on separate readable lines.
Doctor and facility names in search results use a larger, bold, clearly clickable text treatment (with a shared CSS result-name style so global button rules cannot shrink them) and open privacy-safe details modals; doctor details show professional directory information and assigned facilities without exposing patient data.

The shared `AccountMenu` component powers administrator, root, and patient avatar cards, including the same sizing, spacing, gear icon, explicit sign-out glyph, account-settings link, outside-click dismissal, and logout control while retaining each layout's loading overlay. Every host header layers above its following navigation or breadcrumb strip while the menu is open, so the account summary and actions remain fully visible.
Doctor result names use a transparent link treatment rather than a filled button, and each result uses a bordered elevated card with subtle hover motion.
Facility detail dialogs also include assigned doctors, contact channels, operating hours, and available specializations with emphasized labels.
Doctor and facility result dialogs format each detail as a separate labeled-style surface, with emphasized teal labels for clearer scanning and a more modern presentation.
Both dialogs use the shared modal component: a fixed title/close-icon header, independently scrolling body, and fixed footer with Close and optional actions. Dialogs fade and settle into view, animate out when closed by the dialog controls, and ignore backdrop clicks so users do not lose work accidentally. Contained dialogs use a rounded panel with a subdued header surface, clear title hierarchy, and a high-contrast close target without changing accessible dialog behavior. Form dialogs pass their submission state to the shared component, which shows an accessible loading indicator at the left side of the footer until the request completes. It uses explicit `full`, `large`, `medium` (default), and `small` sizes: `full` reaches every dynamic-viewport edge with no outer margin, border, or rounded corner; desktop large/medium/small are approximately 50/40/30% wide, while mobile dialogs use the available width. Contained dialogs are centered and capped at 90% of the dynamic viewport height.
Find Care uses explicit submission only: Enter or the Search button runs the query, with browser autofill disabled for the search textbox. Authenticated patient Find Care enables that action for an empty keyword; public Find Care remains disabled until the keyword has at least three characters.
Submitted searches use either `/api/public/directory/search?type=doctor|facility&q=...` on the public Find Care page or the authenticated `/api/directory/search` patient endpoint. Both paths return doctors with assigned facilities and facilities with address and aggregated assigned-doctor specializations; only the patient response contains facility contact and hours details.
Search results default to a readable list and can be switched with accessible icon controls to a responsive Pinterest-style masonry card deck; both views keep the same result details and dialog action.
Patient pages include a responsive primary navigation bar for Find Care, Appointments, and Shared Files, followed by the notification inbox bell. The bell remains outside the horizontally scrollable link region so its inbox popover overlays the navigation and page content rather than being clipped. Personal My Profile and Account Settings links remain in the avatar menu. The patient side is a clean Find Care home with a full-width doctor/facility search and an internal guard for sessions ending during loading. Booking and appointment management are available at the dedicated authenticated `/patient/appointments` page. The patient Account Settings route uses the same patient portal header, avatar menu, and navigation shell, with content centered in a constrained responsive column.
My Profile at `/patient/profile` reads and updates the authenticated patient's personal information. Its form validates required identity and contact data, displays field errors, and disables every control until saving finishes.
The shared patient header includes the existing MedQueue "M" logo mark and Connected Care Network slogan as a link to patient home. On narrow screens the brand and account menu remain visible while the personalized greeting yields space.
Navigation labels use “Admin Side” and “Patient Side” for easier role-based understanding while routes remain `/admin` and `/patient`.
The administrative dashboard entry accepts only root, admin, doctor, nurse, and staff roles; other authenticated roles receive 404.

The public `/` route is a project home page introducing MedQueue Flow and linking users to sign in; it does not require an authenticated session. Its capabilities footer stays at the bottom of the viewport when the content does not fill it. The router explicitly normalizes `/` and `/admin/` independently so the public root cannot fall through to the admin guard.

Member removal is assignment-only: it removes the user from the active facility but keeps their account and assignments at any other facilities. Doctor removal targets `doctor_facilities`; administrator, nurse, and staff removal targets `staff_facilities`. The assigned-members list searches and paginates through the API, and all its controls are restricted to root and administrator users. Creating a doctor requires a specialization ID; the backend creates the linked doctor and facility assignment in the same transaction.

## Dashboard UI conventions

Every dashboard remove or delete action opens the shared confirmation modal before its request is sent; Escape, Cancel, and clicking outside the dialog leave data unchanged. Fields use the shared focused input treatment. Notices and status chips use semantic colors: green for success, yellow for warning, red for danger, and light blue for informational states. Buttons, navigation, page titles, labels, and tabs use title casing.

The facility-scoped Appointments page is available to root, administrators, doctors, nurses, and staff. It supports API-backed search, detail viewing, pagination, and 20/50/100 row page sizes. Only root and administrators see IDs; root, administrators, and staff can confirm pending appointments and cancel pending or confirmed appointments.
**Today’s Appointments** opens to **My Appointments** for doctors and **All Doctors** for facility admins. Doctors start their own confirmed visits. To hand off a visit, use **Referrals** and obtain acceptance from the patient and receiving doctor. Existing ongoing visits stay with their attending doctor. Facility admins can filter by doctor and open appointment details.

The doctor dashboard metric counts appointments across all doctors and statuses at the active facility. The personal preview shows today’s confirmed visits and ongoing consultations under the treating doctor, including existing coverage records and visits continuing across midnight. **Action needed** uses facility-scoped totals from the dashboard API. The referral and appointment-change lists surface the doctor’s actionable items before history, oldest first. The daily queues use the Philippine calendar and show ongoing, confirmed, pending, completed, cancelled, and referred appointments within their respective scopes. A doctor’s ongoing consultation stays accessible after midnight. The queue refreshes every minute and on facility changes. Only the attending doctor can resume a consultation or complete it after recording an outcome.

Use the icon-only Refresh List action to reload either queue. Doctors can start a confirmed visit when they have no ongoing consultation. Start records the attending doctor, who can then open Consultation and record the outcome before completing the visit.

Daily cards display patient, reference, status, doctor, specialization, date, and time in one readable clinical layout. There is no Details button or modal; only permitted status actions appear on each card.

The ongoing visit is placed first in the deck. The appointed-doctor section extends across the full card width without an inset border or floating box.

The ongoing card has a green left border; confirmed cards have gray left borders. Only confirmed cards have a Cancel button, which opens the shared confirmation dialog for a required reason. Successful Queue In, Complete, and Cancel actions update the cards immediately and then reconcile with a quiet background fetch.

The deck orders ongoing, confirmed, completed, then cancelled visits. The shared searchable status dropdown includes a short explanation for every option and filters the complete loaded list. Completed and cancelled cards have no action buttons; cancelled cards display the recorded reason when available.

Appointment status is represented by a colored icon with its accessible status tooltip rather than a chip. Appointment action icons provide visible hover tooltips and accessible labels.

Listing data columns are sortable while Status and Actions remain fixed. Page-size controls align with pagination buttons, chips use softened borders, and dashboard buttons use solid color fills for clear actions.

Sortable table headers retain the neutral column-header treatment rather than an action-button fill. Status cells pair their colored icon with a text label.

Appointments are separated into pending, confirmed, ongoing, completed, and cancelled tabs. Each status pane has independent API-backed pagination, search, and 20/50/100 row selection. The Pending tab provides a confirmation action, and the API enforces pending → confirmed → ongoing → completed; cancellation is available only from pending or confirmed.

Action columns use icon-only controls selected for their operation, with a custom hover/focus tooltip and accessible name for every action.

Action styling is semantic: view/edit actions use neutral or primary treatments, while remove/delete/cancel actions use danger red.

Status tab panes use a shared accessible tab treatment: the tab strip is scrollable on narrow screens, the active tab has a clear teal indicator and elevated panel connection, and keyboard focus remains visible.

Shared text inputs and textareas use consistent inner padding; selects reserve a dedicated right-side chevron gutter with a themed indicator.

Protected dashboard routes monitor token expiry while open. When the session expires or another request receives an authentication failure, local session and facility state are cleared and the browser navigates to `/logout`, which performs a full reload and returns to the public home page.

Password fields use a centered, compact reveal control with a soft themed surface and clear hover state.

The header facility selector uses a compact 11.5rem control with balanced chevron padding, themed focus treatment, and restrained contrast for a modern dashboard header.

Facility selection uses the same native select treatment as every other dashboard dropdown.

List action columns use content-sized sizing and nowrap controls; search fields have a 300px minimum on larger screens and become fluid on mobile.
On desktop, listing tables wrap non-action cells and avoid an internal vertical scrollbar so the page remains the scrolling surface.

Only the portal-based facility combobox is shown in the header; the legacy inline selector is suppressed to prevent overlap with the account icon.

The facility control is located in the fixed sidebar below navigation, keeping facility context separate from the account avatar area.
The facility switcher sits above the main navigation links, directly below the sidebar identity block.
The sidebar reserves a dedicated vertical gap between the facility control and navigation links for clearer hierarchy.

Dashboard components use a unified 3px border radius across cards, fields, buttons, dialogs, tabs, chips, and navigation surfaces.

The sidebar facility selector adapts to the dark navigation background with translucent surface treatment, light text, and a matching chevron.

An adaptive horizontal separator and breathing space distinguish the facility context block from the main navigation links.

All dropdowns use one standard native select treatment with themed chevrons, keyboard-friendly option menus, disabled states, and consistent option typography.

List action controls and pagination controls use compact sizing to preserve table density while retaining touch-friendly focus targets.

Patient rows are actionable for authorized users: selecting a row opens a privacy-safe, facility-scoped patient summary modal with clearly labeled identity and appointment fields.
Patient detail viewing is exposed through an explicit icon action in the Actions column rather than an implicit row click.
The patients page uses a dedicated directory presentation with explanatory privacy copy, calmer table chrome, and a subtle facility-focused hover state.
The appointment count column is labeled “Visits” and sized to its content.
Visits is now shown only inside the patient information modal, keeping the directory table focused on identity and actions.
The patients listing now includes a facility census header with total count and current-or-previous visit context.
Patient table columns use fixed proportions for names and email with a content-sized Actions column, preventing unnecessary internal vertical scrolling on desktop.
Patient data columns are sortable (ascending/descending); the Actions column remains non-sortable. The patient panel suppresses horizontal overflow and constrains email width.
Patient identity and contact columns now use natural table sizing; only Actions is explicitly content-sized.

All listing Actions controls are compact text buttons with usage-appropriate color and no custom tooltip overlay. Table columns use natural content sizing; checkbox, status, and Actions columns retain explicit sizing where needed. Pagination row selectors and navigation buttons use the compact control size.

Dashboard navigation animates each route (including query changes) into view with a short, reduced-motion-safe fade/raise transition. Data-backed listings show an inline loading indicator while requests are in flight so refreshes and searches have clear feedback.

Doctors and Nurses use the shared facility directory presentation, including sortable natural-width columns, assignment actions, loading feedback, and 20/50/100-row pagination controls. Their page context labels show the active facility name and refresh after a facility switch.

Their panels now share the Patients visual treatment, including the facility directory summary header and responsive table surface. Dialogs use viewport-aware sizing and suppress horizontal overflow.

Members, Appointments, Specializations, and Doctor Schedules now use the same directory panel styling, spacing, borders, and hover transitions for a consistent dashboard experience. Specializations also show the active facility name in the page context label. Member pagination now supports the shared 20/50/100-row selector and sends the selected size to the API.

Patient details use the viewport-level appointment modal treatment. Authorized root, administrator, and doctor users can toggle a full-detail view; the default remains privacy-safe and the expanded request is facility-scoped.

The modal presents the expanded fields in the same labeled detail-grid treatment as Appointment Details.

Patient details now use a polished gradient surface, anchored top-right close control, and clearer visual separation between the title and detail grid.

Assigned Members now show the facility assignment date and a human-readable role label instead of exposing member email addresses in the list.

Member provisioning safely handles both paginated and array-shaped specialization responses, preventing the role selector from blanking the page when Doctor is selected.

The Add Member form starts with email, validates it on blur, and looks up an active account to populate first and last name when available. Successful creation resets the form and role selection.

Lookup responses also include the existing account's active role, which is applied to the controlled Role selector.

The lookup captures the form reference before the asynchronous request, ensuring returned names and role are reliably applied after the email field loses focus.

The Add Member form is content-focused with a 28rem desktop maximum width; the Assigned Members panel retains the remaining grid space.

All operational list views, including Appointments, show an explicit empty-state message when the API returns no rows.

Authenticated users manage passwords and idle-session timeout under Account Settings. The header avatar opens an Account Settings/Logout menu; sidebar account details and sign-out controls are removed.

The Change Password form requires a confirmation value and provides centered Show/Hide controls for the current, new, and confirmation password fields.

The avatar menu uses an elevated compact account card, a role badge, clearer menu spacing, and an isolated danger treatment for Logout: transparent by default with a soft red hover/focus surface and a slightly stronger active surface. The profile header uses a subtle teal gradient and the menu width/padding are tuned for a polished card presentation. The admin and patient avatar menus share this same card treatment.

Doctor Schedules uses the facility schedule board with a doctor filter, schedule cards, and the Add Calendar Slot form. Schedule rows remain scoped to the selected facility and active doctor assignments.
Doctor Schedules now presents the active facility name above the full month calendar with concise doctor-only labels. Selecting an item opens a centered details popup with the full date/time information and a facility-scoped Remove action.
The calendar uses soft teal event cards, a quiet grid, compact day cells, hover elevation, and responsive sizing to match the dashboard visual language while reducing page scrolling. Schedule details identify the doctor’s specialization in a highlighted badge, format times in 12-hour AM/PM notation, and use an elevated details card.

Creating a schedule uses an Add Schedule button beside the doctor filter, which opens the centered modal form with labeled fields and explicit cancel/submit actions. The filter control is height-aligned with the action button.

After a successful save, the modal closes and its captured form element is reset safely after the asynchronous API request.

The avatar menu is a lightweight text-style popover with a subtle entrance animation and semantic danger styling for Logout.

The admin and patient avatar popovers share the same profile card treatment, including user initial, matching name/email sizing, role badge, spacing, and action styling. Logout actions are explicitly transparent across all states, with red text and only a soft adaptive red hover surface. Avatar menu popups use fully opaque white surfaces so dashboard content never shows through.

The avatar trigger explicitly centers its initial with zero padding and a one-line-height treatment.

The trigger is styled as a compact circular account control with a soft teal surface, visible border, elevation, and open-state feedback.

Logout is separated from navigation with a light divider and dedicated danger emphasis while remaining a text-style menu action.

Logout now uses a small exit-arrow cue, transparent background, and red text in all states.

The Logout row has no border or hover animation and remains a simple red text action with its exit icon.

The avatar Logout control also carries an explicit transparent-state selector to prevent inherited button backgrounds from affecting it.

Menu actions remain clickable while the popover is open; outside-page clicks close the menu without intercepting Account Settings or Logout events.

Logout displays a blocking signing-out preloader before the redirect to the login route.

The preloader remains visible for approximately 3.5 seconds before the logout request and redirect begin.

The sign-out overlay is explicitly fixed to all four viewport edges (top, right, bottom, and left).

It is rendered outside the animated content container so transformed ancestors cannot constrain its fixed positioning.

Account Settings uses a gear cue and Logout uses an exit-arrow cue, giving each menu item a clear, familiar affordance.

Appointments, Members, Specializations, and Doctor Schedules now include Patients-style facility summary headers and shared panel hierarchy.

Doctor Schedule cards and their empty state use a consistent padded content region beneath the summary header.

All modal headers use an accessible icon-only close button; modal footers retain a visible Close action.

All dashboard dialogs share a modern modal surface: softened backdrop, elevated panel shadow, compact 3px radius, consistent heading treatment, and a restrained entrance animation.

Appointment details use the same modal pattern with a structured record header and labeled detail grid.
Pending appointment Confirm actions use a distinct solid teal success treatment instead of the neutral View Details style.
Appointment confirmation dialogs place their event icon beside the title and use action-specific Confirm button colors: teal for approval and red for cancellation.
Admin and patient side logout overlays remain visible for a randomized one-to-three-second period before logout completes.
Appointment cancellation dialogs on both dashboards include an optional reason field; blank reasons remain valid.
The reason remains optional for pending appointments and becomes required when cancelling a confirmed appointment, with the confirm action disabled until entered.
Patient appointment rows use the concise “Cancel” action label while the modal retains the full confirmation wording.
The desktop appointment panel is shortened by approximately 30px while preserving internal row overflow scrolling.
The surrounding desktop shell suppresses the page scrollbar so only the appointment list scrolls.
When a patient attempts to reuse an active schedule, the page shows a warning link and opens the conflicting appointment in the standard details modal.
The Book An Appointment facility list is populated from the active-facility directory.
The patient appointments workspace uses appointment-specific headings, a content-sized booking card, and a viewport-aware appointment list that scrolls internally on desktop.
At desktop widths the page shell is viewport-constrained to prevent a second page-level scrollbar.
Appointment details use emphasized labels, merged names, readable date/12-hour time formatting, a dedicated doctor section with specialization, full-width notes/cancel reason fields, and role-aware ID visibility.
The admin Today’s Appointments panel keeps the nearest five visits without a redundant status chip, displays each appointment date above its localized time, and includes resolved patient contact details, doctor names, and specialization context. Upcoming Doctor Schedules omits the redundant count badge while retaining its schedule records.
The appointment modal uses an explicit viewport-level backdrop so it is never constrained by the table container.
The 404 page returns users to Home and exposes Logout only when a session exists; that action uses the same `/logout` route and full-page reload as the dashboard avatar menu.
It is rendered through a document-level portal so transformed dashboard content cannot alter its centered viewport positioning.
Its dialog panel is explicitly centered within that viewport and scrolls internally when content exceeds the available height.
The patient facility combobox search prompt is explicitly “Search By Facility Name Or Address.”

Source organization follows a feature-friendly React structure: reusable UI lives under `src/shared/components`, layouts under `src/shared`, pure helpers under `src/utils`, API access remains in `src/api.ts`, and route composition lives in `src/routes/routes.tsx`. Web tests live in `tests/unit` and `tests/integration`; run the unit suite with `pnpm --filter @medqueue/web test:unit`.
Page components are grouped under `src/pages/admin`, `src/pages/patient`, and `src/pages/root`; route composition is maintained in `src/routes/routes.tsx`. Each root directory route owns its page-specific actions and dialogs, using only shared data and table primitives rather than a catch-all directory page component. Global Tailwind theme tokens and accessible defaults are maintained in `src/app.css`.

## Source conventions

## Realtime notifications

All signed-in portals use the shared notification bell. It opens on **Unread**. **All notifications** shows the recipient's read and unread history and can load older items. Facility request notifications open the original conversation. Referral and appointment-change notifications open the corresponding authorized workflow for supported roles.

Admin and root layouts mount one `RealtimeProvider`, which owns an abortable authenticated SSE connection and the notification bell before the avatar menu. It de-duplicates events, bounds reconnect backoff, reloads stale list/dashboard routes only when no editable control has focus, and leaves active forms intact with a stale-view signal. The server event is an invalidation signal, never record data. Development seeding uses this same flow for facility-member and appointment creation notifications. Configure `VITE_REALTIME_ENABLED=false` to disable it in a web build; align the API origin with `VITE_API_URL` and ensure the proxy supports unbuffered SSE.

Directory tables, facility workforce listings, and root detail dialogs use the shared `UserAvatar` control. It renders the returned `avatarUrl` as a compact photo and replaces absent, empty, or failed image sources with an accessible person icon; raw avatar URLs are never displayed as table data or detail fields. Uploaded avatar media is fetched with the current session and is available only to its owner, root, or an authorized operational user who shares a facility with that patient or clinician.

Route presentation is centralized in `src/routes/RoutePresentation.tsx`: it updates the browser title and shows the shared loading overlay for link, button, and browser-history URL transitions. `src/routes/pagePresentation.ts` owns the route-title mapping and shared table-grid class. Admin, root, and patient navigation use `src/shared/components/NavigationIcon.tsx` for decorative SVG icons.

The shared portal transition overlay uses a 70% opaque backdrop with fully opaque white loading text in both themes.

Route title matching normalizes trailing slashes and the optional `/admin` basename before resolving public, patient, root, and operational routes—including detail records and root tools—so a valid loaded page never receives the fallback “Page Not Found” browser title.

The admin portal reuses the root portal's page-semantic icon family for matching sidebar destinations, while labels, routes, and authorization remain portal-specific. Patient Account Settings and the shared avatar menu reuse the same settings glyph. This presentational change has no API, authorization, or migration rollout.

## Role dashboards

My Practice Today lists incoming referrals and appointment changes awaiting the signed-in doctor's decision at the active facility. Today's Appointments shows intake readiness on confirmed and ongoing visits. The consultation view shows the latest recorded vitals for the visit. Unsaved diagnosis and prescription changes trigger a warning when leaving through portal links or the notification bell, and when reloading or closing the page. Facility switches use the existing discard confirmation.

The doctor-only Patient Consultation route at `/admin/patients/:patientId/consultation/:appointmentId` places Current Consultation and History tabs after its Active Consultation card. The active-visit summary tells the attending doctor to review the booked patient complaint before recording the clinical outcome. While an appointment is ongoing, Current Consultation separates the saved patient complaint, diagnosis, and prescription; it creates one required diagnosis/prescription outcome and becomes an edit form after the first save. Edits require an explicit warning confirmation. Diagnosis and prescription use a minimal Tiptap editor with bold, italic, bulleted-list, and numbered-list controls, without a live preview. Structured content is rendered only through Tiptap’s fixed schema, while legacy Markdown remains safely read-only. Completed appointments display the outcome read-only. History is a facility-scoped vertical timeline of the patient’s recorded outcomes, with the appointment reference, attending doctor/specialization, local appointment date/time, and Philippine-formatted creation timestamp.

All existing appointment status tabs and consultation panes use `src/shared/components/TabbedUi.tsx`. Its default visual treatment is the modern consultation-style underline, and it standardizes controlled selection, arrow/Home/End keyboard navigation, and ARIA tab/panel IDs; `TabbedPanel` owns associated visible panels. New dashboard or patient tabs must use these shared components rather than page-local tab markup.

The patient booking form and the admin staff Create Appointment form offer an optional Patient Complaints field. It is limited to 2,000 characters, is saved with the appointment, and is visible only in the patient's own appointment list or the authorized admin appointment details dialog.

The administrator dashboard remains for root and administrator roles. Doctor, nurse, and staff dashboards use their own page structure and compose small shared presentation and staff appointment-form components from `src/pages/admin/shared/`. Doctors see only their own active-facility appointment and schedule lists; nurses see daily facility coordination data; staff can create a pending appointment for an existing facility patient and an available doctor schedule. All four dashboards show the same facility-wide metric cards. The staff patient picker is the shared searchable dropdown, so its built-in search is the sole patient-search field in that form. The Admin Search page gives doctors Patients and active-facility Appointments; administrators additionally receive Doctors. The Root Search page remains separate and database-wide.

The administrator facility selector appears only when the current user has more than one authorized facility; the sidebar continues to show the active facility context. The Daily Operations header marks the active facility view with a green status dot in both light and dark themes. The shared `Alert` component accepts a semantic variant, caller-provided content, and an optional icon. Administrators see its urgent warning variant below the top bar when the active facility has pending appointments created before the current Philippine calendar day and scheduled at least three days ahead. The alert exposes only the qualifying count. Appointment-queue Notify actions render only for confirmed appointments and only for administrators and staff. The API enforces the same role and status constraints, then renders the active facility's `appointment-reminder` template for the selected appointment's patient.

Root/admin, doctor, nurse, and staff metric cards use the same `DashboardMetrics` component and Today’s Appointments · Current Facility caption. The shared set shows appointment, male-patient, female-patient, and adult-patient metrics; the child-patient metric is intentionally omitted. Their already-authorized overview responses select all non-deleted appointment records for the active facility on the Philippine local day, regardless of doctor or status. Demographic cards use the same visit set as the appointment total. Cards clear stale facility values while the next overview loads; role-specific lists remain independently scoped.
The API registers the role dashboard overview ahead of its legacy single-role identity route, allowing assigned doctors to load their dashboard for the current facility without an erroneous route-level 403. Existing active-facility authorization remains enforced.

Patient Find Care and operational Search use the dropdown’s integrated variant for their category picker, making it visually continuous with the query field while preserving the searchable menu.

Find Care submits with Enter or the Search button. Its query and doctor/facility scope control are borderless, relying on the shared elevated surface and visible focus feedback.

Public and patient Find Care present an inline error notice when their directory request fails, rather than leaving the result region blank.

The shared dropdown renders its popup through the document body and measures the viewport when opened, resized, or scrolled. It selects a bounded left/right and above/below position, preventing clipping by dashboard panels or overflow beyond the visible page area. Its trigger, search input, and popup use the same white surface, silver border, teal focus ring, and mint option states as other form fields. Every light-theme option declares an explicit white default surface and readable slate copy, and uses the portal border token rather than an action-button color utility; selection, hover, and keyboard highlight share the mint state. The header facility switcher intentionally keeps right alignment and scales its trigger width for smaller viewports.

All native text inputs, textareas, and selects inherit that same clinical-teal border and soft teal 4px focus ring from `app.css`; checkbox and radio controls retain their semantic accent treatment. Borderless integrated search controls apply the focus state to their containing surface.

White bordered `section` and `article` cards share a Tailwind baseline: slate-200 border, 3px radius, `shadow-sm`, and `self-start` so flex/grid layouts size cards to content rather than stretching them. Deliberately fixed internal-scroll panels remain exceptions.

Buttons use Tailwind-only semantic swatches: clinical teal normal, slate/white secondary, sky info, emerald success, amber warning, and red danger. They share a transition, visible teal keyboard focus ring, and disabled cursor/opacity state; legacy `mq-*` presentation classes have been removed.

The shared admin and root sidebar toggles use the same filled primary treatment as other portal navigation actions. Their dark-mode-specific override retains a low-light teal surface without relying on an outlined fallback.

The shared avatar menu is used by both workspaces; it fetches the signed-in user's private avatar rendition with the active session, refreshes after an upload, and falls back to the user's initial when no image is available. Its Account Settings and Logout actions intentionally use the same readable font size.

Shared keyboard behavior is centralized in the account menu and searchable dropdown. Account-menu triggers support Arrow Down and Arrow Up to open and focus the first or last action, while Escape closes the menu and restores focus to its trigger. Searchable dropdowns open from Arrow Down or Arrow Up, keep a highlighted filtered option, support Arrow keys and Home/End navigation, choose the highlighted option with Enter, and return focus to their triggers after Escape or selection.

On desktop, the operational sidebar also keeps a full-width, read-only signed-in user footer pinned flush to its bottom. It displays identity and role context without card borders or a contrasting panel; the header avatar menu remains the account action control.

Shared controls include comments describing their public behavior, while reusable matching and sizing rules live in `src/utils/` so they can be tested without a browser. Page and reusable-component presentation uses Tailwind utilities directly; `app.css` is reserved for Tailwind setup, tokens, accessible base styles, and shared primitives.

Shared list pagination keeps the result summary separate from its page-size and navigation controls. On wider layouts, the summary and controls align at opposite edges of the list footer; on narrow layouts, they stack with consistent spacing while Previous, page entry, and Next remain a single grouped action.

Run the dependency-free unit tests from the repository root:

```powershell
pnpm --filter @medqueue/web test:unit
```

## Root system monitoring

The root-only System Status workspace at `/root/tools/system-status` starts with recent account presence by role, including root users. Below it, four metric cards show active users, PostgreSQL database size, API and web application disk usage, and API process memory. The metric cards form one row on wide workspaces and wrap on narrower screens. The App version panel follows the metrics and shows the running release and deployment state. Presence uses a ten-minute heartbeat window for informational reporting. The root-authorized endpoint returns aggregate resource readings and role counts. Disk usage covers the deployed application directories, and web assets run in each visitor’s browser.

System Status uses the standard portal header spacing when root page headers are visible. Hiding root page headers in Visuals removes the header and its space.

The App version card shows the running `major.minor.patch` version and its short commit ID when available. It shows the target version and commit for a pending, active, or failed rollout. If the checkout has yet to fetch the target commit, the card shows its commit ID until the release number is available. Deployment and metrics refresh independently every 15 seconds while the tab is visible. Returning to the tab or reconnecting to the network triggers a check. Earlier readings stay visible during refreshes, and failed checks retry automatically.

## Appointment and patient detail workflows

Root Appointments filters status, facility, and doctor at the API before pagination. Pending/confirmed records offer Cancel; confirmed cancellation requires a reason, with inline errors and retained records. Reference Code opens a wide shared dialog containing patient identity, appointment details, and an explicit sensitive-data reveal. Dates and times share the Schedule column; statuses use colored icons and title-case labels.

Root and admin patient details use the shared clinical-record layout with care totals and an explicitly disclosed personal-data section. Their care timelines render responsive three-column appointment-card decks. Root uses shared searchable facility and doctor filters; admin uses the doctor filter only because its active facility already defines the authorized scope. Both support server-applied date ranges. Each recorded clinical outcome is fetched and disclosed only from its own appointment card, while the clinical privacy notice remains visible. The patient appointment record, patient outcome detail, and doctor consultation use the shared read-only renderer for saved Tiptap outcomes and legacy Markdown.

The shared ProfileForm supports patient and operational pages. The admin sidebar (desktop and mobile) links all operational roles to /admin/profile, using /api/admin/profile/mine. The patient form retains /api/profile/mine and its patient-only guard. The signed-in user's identity determines every update; facility selection does not determine ownership.

Verification: web production build passes; appointment table and explicit sensitive-data dialog verified in the local browser. Profile validation and root database regression tests pass. Project-wide formatting still reports 37 pre-existing files; changed source is formatted.

Final browser verification covered patient name layout, status totals, the single latest-appointment summary, personal-data reveal, and the operational My Profile page with populated self-owned fields and sidebar navigation.

Admin and root portal detail dialogs share `RecordDetailSection` and `RecordDetailGrid` for a modern clinical record presentation. Appointment, patient, schedule, directory, and search details use the same labeled slate field surfaces, teal context labels, and readable code/metric emphasis. The change is visual only: root-only sensitive-data controls and facility-scoped authorization are unchanged.

Patient detail views begin with a shared provider-record-style clinical header and place visit history before protected demographic/contact information. The root portal still fetches sensitive patient fields only after the explicit action; the admin portal keeps details limited to the active facility and authorized roles.

Admin and root sidebars use page-semantic navigation icons, so each destination remains recognizable in expanded and icon-only layouts. Shared list pagination provides Previous/Next controls and a bounded page-number input; submitted values are clamped between page 1 and the server-reported total, preserving the existing server-side pagination and authorization boundaries.

# Template and file-management client contracts

Managed files are private by default: root can access every file, while other users can download only files they own or files whose owner explicitly shared access with them. The interface separates Own files and Shared files, supports multi-file deletion for owned files, and manages grants from the shared accessible dialog. Its private-file context card separates existing download access from the facility-recipient panel. In an operational workspace, accessible role tabs group active members and patients with care there into All, Doctors, Nurses, Staff, Administrators, and Patients; member rows display their role.

The access dialog uses the shared tab UI for People with access, Share access, and Network users. It uses the available dialog height, while its tab buttons retain their natural content widths. Share access uses `react-tag-input` autocomplete for multi-recipient selection within the same input surface, allows normal text paste into its search field, and has no focus box shadow. Its selected panel fills only the remaining modal body and scrolls independently when its content overflows.

The public and patient **Our Network** pages share `NetworkFacilityCards`. They begin with 24 privacy-safe facility cards in a responsive, Pinterest-style masonry deck, so each card keeps its natural content height instead of adopting a uniform row height. Cards use a clinical status rail, facility marker, location and care-team metadata, and an explicit linked facility name. The search guidance and advanced-filter trigger share a responsive row, with vertically centered controls. Expanded filters use a padded mint surface: controls stack on small screens, form two columns on medium screens, and keep a compact Near Me action and three selectors at an exact shared, directly applied, clipped 44px trigger height on large screens. The clear-filters action appears alongside the advanced-filter trigger instead of adding another filter-grid row. The specialization selector is a persistent checkbox multi-select that summarizes its active count in the trigger instead of creating chips below it. Public names open `/our-network/facility/:facilityId`; patient names open `/patient/our-network/facility/:facilityId`, where the patient also receives booking controls. Both profiles show only privacy-safe contact and hours details plus active doctors and their specializations. The directory uses an accessible `IntersectionObserver` sentinel to request subsequent pages as the visitor approaches the end of the list.

Template and file API calls stay centralized in `src/api.ts`. `uploadManagedFile` deliberately sends multipart form data without a JSON content type. Facility template pages must carry the selected facility ID; root pages must never read or submit facility context. The TipTap image control uploads public template assets through this same path with its template-asset marker, then inserts the dedicated template-asset URL; File Manager uploads are always ordinary private managed files. Managed files separate owned and shared access, and only owners may grant or revoke a recipient's download access; generated reports and patient data remain private.

TipTap editors and standalone document surfaces use the shared white page with dark text in both themes. Inline read-only diagnosis and prescription fields in patient records inherit the surrounding record's colors. Report templates strip legacy portal-colored markup and use fixed office-document colors.

The admin sidebar exposes File Manager and Template Manager immediately before My Profile. Template Manager is available only to administrators and root users and is always tied to the current facility selection. Its header does not repeat or expose the internal facility ID: the shared sidebar is the single visible facility-context control. It uses a page-focused TipTap workspace: a compact left template list, organized with full-width Email and Report tabs that share one separator with the list, that fills the workspace height; a centered document canvas; and an approved-variable catalog that moves below the editor on standard desktop widths and becomes a compact right rail only on extra-wide screens. The email canvas remains a centered 600px document on wider screens, with comfortable internal padding, and shrinks to the available width on narrow screens while its editor iframe fills the surrounding workspace. Email and report editors announce a loading preloader until their selected template content is ready. Template rows use a teal background accent for hover and selection, including in dark mode; selection has no visual border. The root workspace shows only global templates and excludes facility-specific assignments. The catalog groups deployment-safe portal links separately from template data. Its portal-link list has a fixed height and a slim teal scrollbar. Facility templates can insert public registration, sign-in, public-home, admin, and patient URLs; root defaults additionally offer the root-administration URL behind a confirmation dialog. Its accessible full-screen dialog reaches the viewport edges and uses a fixed two-column workspace: TipTap fills the dialog body while the variable catalog scrolls independently beside it, with variable cards retaining content-height rows instead of stretching down the rail. It retains the existing HTML contract and provides Escape and close controls to return to the workspace. Server authorization remains unchanged. File Manager is an owner-scoped upload workspace for operational users, matching the API's ownership model; the root sidebar exposes separate root-only workspaces for every managed file, upload policy settings, and global templates. Its file rows use recognizable icons for images, PDFs, documents, spreadsheets, presentations, media, archives, and generic files; compact table action buttons use icons with explicit accessible names, native hover labels, color-coded intent, and visible focus. Root File Manager uses the shared tab UI, defaulting to All managed files with upload-policy controls in the following Policy tab. Both features use lazy routes, visible pending/error states, and shared accessible dialogs for destructive actions. Root and facility portal page headers share the same clinical surface, include a bottom gap before filters and content, and use full-width search controls with a following content gap.

Root and facility pages place search, filters, and page-level actions in the shared Page actions card below the title band. Search controls align to the right edge on desktop and use a 22rem (about 350px) text field while remaining full-width on narrow screens. Announcement workspaces use accessible General announcements and Portal alerts tabs. Facility admins and root managers also have a Scheduled tab to edit or delete future posts before publication. General renders full social-style posts and Portal alerts remain visible only for the three days after publication. The tab panels use the portal page container's scrollbar and progressively reveal further posts instead of creating their own height-constrained scroll regions. The announcement editor uses a full-height extra-large modal with icon-led rich-text controls and public image insertion; published announcements are read-only.

Find Care opens with Facilities selected and loads facility results beneath the search bar for both guests and signed-in patients. Guest results use the public directory and its 50-result limit. Patient results use the authenticated directory and offer Book now. Empty guest submissions, including whitespace-only input, return to the facility list. Empty patient submissions browse the selected category. Typed searches retain the selected category and require at least three characters.

Patient Find Care shows **Previously Visited Facilities** when the patient has completed visits at facilities that are still eligible for booking. It lists up to five distinct facilities, most recent first. Open a facility to view its profile or select **Book now** to open the existing booking form with that facility selected.

The patient receives a private confirmation notice when a facility confirms a booking. An open Appointments list refreshes on realtime updates. Referrals and appointment changes put items needing the patient’s action ahead of history, including destination referrals ready to book. Patient Find Care shows compact lists for upcoming confirmed visits, items waiting for confirmation, and outstanding actions. Each list previews up to three items and links to the relevant pages for more. In **Appointment Changes**, proposals awaiting the patient appear first, with original and proposed times side by side and a link to any accessible replacement. Completed appointment details can start a follow-up with the previous facility and doctor where eligible. Confirmed details show available facility directions and instructions and offer a generic calendar file. The downloaded event is a snapshot and does not sync later changes.

## Same-facility referrals

Doctors use Referrals in the facility portal; patients use Referrals in their portal. A referring doctor must currently own a confirmed/ongoing appointment and both doctors must have active assignments in the same active facility. The receiving doctor can review the selected disclosure before patient approval. The disclosure contains existing patient identity/contact data and current vitals, an entered history summary, medications, symptoms/reason, and up to 10 private managed documents. Blood-work and imaging reports are documents, not new structured lab fields. Existing referrals still display any previously shared historical vitals.

The original appointment remains with the sender until both named participants accept. Acceptance transfers the existing appointment, preserves its date/time and facility, and adds a referral tag; it does not create a new appointment. Overlapping visits and another ongoing consultation block takeover. Before changing the attendee, saved working notes are preserved with the outgoing doctor in an immutable referral archive and the working outcome is reset for the receiving doctor. The sender can view the selected disclosure/archive but cannot continue writing the transferred consultation. Existing completed appointments are not rewritten. Source appointment changes invalidate acceptance. Either participant can decline; the sender can cancel a pending referral. Declined/cancelled referrals revoke the receiver's referral detail and document access.

The Referrals workspace hides cancelled and declined referrals by default. Use **Show cancelled and declined referrals** to see their summaries. Closed referrals have no details or document actions in this workspace.

The API exposes GET /api/referrals/options (doctor), GET/POST /api/referrals, GET /api/referrals/:id, POST /api/referrals/:id/respond, and GET /api/referrals/:referralId/files/:id. Lists are limited to the latest 100 participant records; doctor/visit choices are limited to 500/100. Identity and clinical data are not put in notification text. Patient IDs are internal account identifiers, not government IDs. The stored person.gender field supplies the existing sex/gender value; this feature does not introduce another demographic field. Both acceptance timestamps, creation, viewing, document download, cancellation/decline and takeover actions are recorded. This same-facility workflow does not grant blanket record access; cross-facility behavior is described below.

Deployment requires migration 20261030120000_same_facility_referrals (four new tables, no dropped existing tables/columns). Back up the database before deployment and apply through pnpm api:db:migrate when its migration history is aligned. On a legacy database with known baseline-history conflicts, review/apply this additive SQL in a transaction without falsifying the old history; its IF NOT EXISTS clauses allow later migration replay. Do not reset or seed existing clinical data to deploy this feature. API and web must be deployed with the migration. The migration does not change patient records; clinical handoff changes occur only when users approve a referral.

Referral PostgreSQL tests run with REFERRAL_TEST_DATABASE_URL configured using synthetic session-local temporary tables; fixture transactions are rolled back. Run pnpm --filter @medqueue/api exec vitest run tests/integration/referrals.test.ts. No credentials or patient data should be committed.

Referral pages use one portal shell: the doctor route's guard owns the administrator layout, while PatientOnlyReferrals applies the patient role/profile checks and the patient page owns its patient layout. Child referral pages do not nest dashboard shells or add another viewport-height scroll region; they use the full content width supplied by the matching portal.

Referral submission shows a live sending indicator and a dismissible success/error notice directly below Send Referral. Success is shown only after the create API succeeds; failures preserve the entered fields and attached file selections. The notice is announced to assistive technology and brought into the nearest visible area without animated scrolling.

Transferred outgoing referrals are labeled Read-only history and display the receiving doctor and handoff time. Live appointment details show the receiving doctor under Confirmed by after both acceptances, with Referred by and handoff time; any original booking confirmer is shown separately. Blank historical confirmation names display Not recorded rather than an empty value.

## Cross-facility referrals

Doctors can select an active receiving facility and a doctor assigned there. The selected clinical disclosure and private attachments remain available only to the named participants; the receiving doctor may review before patient approval. Both acceptances close the original confirmed/ongoing visit as Referred without changing its facility, original doctor, or saved outcome. The source remains historical; it is not moved to the receiving facility.

After both acceptances, the patient uses Book receiving facility to request a separate appointment through the existing schedule/availability workflow. The destination doctor and facility are fixed for this referral, including rescheduling. Booking links the new visit atomically and cannot be repeated for the same referral. Referral acceptance does not confirm the new appointment. Same-facility takeover continues to work as documented above.

Apply migration 20261030180000_cross_facility_referrals before deploying the API/web. It adds the Referred appointment status, destination facility and appointment references, and indexes; existing referrals are backfilled to their source facility. No reset or reseed is required. See [ADR 0131](../../docs/adr/0131-cross-facility-referrals.md).

## Ongoing weekly doctor duty

Add Calendar Slot supports either a single session or Repeat weekly until stopped. Select the first duty date, weekdays (Sunday=0), and one or more non-overlapping time blocks, with capacity per block. Any valid minute from 00:00 through 23:59 is accepted; the end must be later than the start on the same date. The old 7am/3pm form limits are removed.

Weekly presets persist without an end date. Calendar, dashboard, root schedule, availability, and booking reads publish ordinary doctor_schedules rows for the next 366 days and extend through later requested dates. The existing booking flow consumes those rows. A generated-through watermark prevents duplicate publication and prevents removed individual occurrences from returning. Existing dated sessions take precedence during later publication; initial overlapping sessions or ongoing weekly presets for the same doctor, including at other facilities, reject creation.

Remove an individual unbooked occurrence for an off day/event. Stop weekly preset removes future unbooked sessions and prevents further publication, preserving today's sessions, booked visits, and past records. To change the regular pattern, stop the preset and add its replacement from the desired date; overlapping retained bookings must be handled before publishing conflicting availability. Booking and removal serialize and recheck availability in the transaction. API access remains facility-scoped for authorized administrators/staff; root reads remain database-wide.

Apply the weekly scheduling and nurse pairing migrations before starting the updated API/web. They add doctor_schedule_presets, a nullable preset_id on doctor_schedules, and optional nurse pairing on presets. The selected nurse applies to all submitted time blocks and their weekly occurrences. Existing schedules and clinical data are preserved. No reset or reseed is required. The API extends POST /api/admin/schedules with weekly, weekdays and blocks, adds GET /api/admin/schedule-presets and DELETE /api/admin/schedule-presets/:presetId, and accepts through on GET /api/admin/schedules.

Single-date schedules also support multiple time blocks through Add time block. All sessions are saved together with the same doctor, facility, date and capacity per block; a conflict rejects the whole batch. The schedule capacity hint sits below its full-width input to prevent overlap in narrow dialogs.

Doctors can open My Schedule at /admin/schedules to view only their own admin-assigned sessions at the active facility. The shared calendar and session details are read-only for doctors; directory/preset management controls and requests are omitted. GET /api/admin/schedules allows the doctor role but enforces the authenticated doctor user in its query alongside active facility authorization, regardless of the requested doctor filter. All scheduling mutation endpoints retain their existing admin/staff/root role restrictions. Appointment duration and admin booking behavior are unchanged.

## Calculated appointment times, overtime and relocation consent

New calendar blocks can calculate by duration (default) or patient capacity. Every block has its own positive whole-minute value and live preview. Duration mode produces floor(block minutes / duration) appointments; capacity mode derives floor(block minutes / capacity), keeping the requested count and leaving the remaining minutes unallocated. Patients select a date and an individual available time. The options omit occupied times, including legacy block starts. Open patient booking forms refresh periodically and on window focus. Booking forms refresh availability when a selected time is rejected. Appointment duration is stored on each new visit; pending/confirmed/ongoing/completed reservations occupy capacity, while cancelled/referred visits release it. Booking, pending edits, staff creation, cancellation, referral handoffs and relocation completion share the scheduling lock and recheck current availability.

Bookable dates are bounded to the rolling published year (next 366 days in the Philippine calendar); availability requests cover at most 366 days and can filter by doctor. The patient form loads one date at a time rather than publishing decades of preset occurrences. Slot keys distinguish times within one duty block. An owned pending appointment can be excluded from availability for editing; the API verifies ownership/facility first. Existing legacy booked blocks retain their original queue arrangement.

In **Today’s Appointments**, **Record timing reason** lets the doctor note a delay, unattended visit, hold, or extension. The latest note appears in the queue and appointment details. Recording a reason leaves the status, planned time, and elapsed consultation clock in place. Facility admins and staff can use **Appointments → Notify of delay** on a confirmed visit scheduled today. It sends a private patient portal notification with an optional estimated delay and keeps the confirmed booking. Use the existing cancellation or appointment-change workflow for booking changes. Planned minutes do not impose a consultation cutoff. Actual start/completion timestamps are recorded on explicit transitions. Ongoing consultations remain accessible after midnight, and doctors cannot start another consultation while one remains ongoing. Doctor daily cards and facility visit details show elapsed time/overtime without automatically moving later visits or ending treatment. Old ongoing visits without a reliable start timestamp are not backfilled with guessed times.

Appointment Changes is available in the patient and facility portals. The appointment picker searches loaded visits by patient, reference, doctor, facility, date, or status and sorts by date and time or patient name A–Z. Patients, assigned doctors, and active facility administrators/staff can propose another available time for an upcoming or cancelled visit. The target remains at the same facility with its current treating doctor; use the existing referral workflow for doctor/facility changes. The proposer’s own patient/doctor acceptance is recorded; an administrator cannot accept for either participant. Both patient and receiving doctor must accept before the system atomically creates a replacement confirmed visit and cancels the original if still active. Notes/outcomes/history on the original remain intact. Declining/cancelling a proposal leaves the original unchanged. Proposed times are not held; final acceptance rechecks capacity and fails safely if taken.

Explicit cancellation revokes outstanding relocation proposals and sends privacy-safe patient/doctor notifications. Starting consultation or completing a referral also cancels stale relocation proposals. Cancelled visits require fresh two-party consent to rebook. Referral attribution follows accepted relocation chains, and replacement clinical records retain current-doctor access restrictions. The original referral approval and appointment confirmation remain distinct. Notification/outbox writes can join the consent transaction, preventing a notification failure from leaving a partially reported successful move.

Apply migration 20261101140000_appointment_slots_and_relocations before API/web deployment. It adds appointment minutes to duty blocks, actual consultation timestamps, and appointment_relocations with one pending proposal per source visit. It converts only future unreserved legacy blocks using their configured capacity and enriches active presets for future publication; already reserved blocks, patient appointment times, clinical notes and histories are preserved. No reset/reseed is required. GET/POST /api/appointment-changes, GET /api/appointment-changes/options and POST /api/appointment-changes/:id/respond enforce patient ownership, named doctor identity, active facility assignments and explicit participant consent. Root/nurse roles are not added to this facility workflow.

Availability clients request slotView=individual to receive distinct slotKey values for patient times within a block. Calls without that flag retain block-start choices and stable numeric schedule IDs, so older cached clients cannot confuse multiple appointment times sharing one duty block. Appointment detail links can prioritize an authorized source visit in the relocation picker without expanding its ownership/facility scope.

Pending clinical referrals must be resolved before a time-change proposal can be created or accepted. Accepted referrals keep their attribution through relocation. Explicit cancellation closes any pending source referral, records the cancelling actor in its referral events, and notifies the receiving doctor; it never silently transfers clinical responsibility. The relocation screen exposes this workflow state without including clinical referral details.

## Facility Requests

Open **Tools → Facility Requests** in the facility portal. Doctors, nurses, and staff can send a private operational concern, optionally identify affected dates, and follow up while it is open. Facility administrators review conversations, reply, and set Open, In review, Resolved, or Declined. The tool includes saved-message confirmation, pending controls, pagination, refresh, and facility-switch cleanup. It retains the shared clinical theme and labels every form control.

Only the sender and active administrators at the selected facility can read a request. Root and patient routes are excluded. Avoid patient records and personal medical details in messages. Request statuses do not automatically change duty blocks or bookings; use Schedules and Appointment Changes for those workflows. See [ADR 0134](../../docs/adr/0134-private-facility-requests.md).

Team Requests starts with open and in-review requests. Administrators can filter the full queue by status and category. Senders see affected dates and a preview of the latest administrator reply in their list. Clicking a facility-request notification opens its conversation in the assigned facility. For a doctor’s leave, off day, or scheduling conflict, **View Doctor Schedule** opens their calendar and highlights the first affected date when supplied. Use the existing appointment-change workflow for any affected patient visits.

## Scheduling review fixes

Calendar loads cancel superseded requests and ignore stale responses when changing months, doctor filters, or facilities. Patient editing and staff booking use the same calculated times as availability. Booked cross-facility referrals include an Appointment Changes link so patients can propose a new time after cancellation, with fresh patient and receiving-doctor approval. A linked booking is not presented as proof of its current status. See [ADR 0135](../../docs/adr/0135-consistent-scheduling-and-handoff-guards.md).

### Close a single calendar occurrence

Open a doctor time block in **Schedules** to see affected visit references and open **Appointment Changes** for a proposed replacement. **Close to new bookings** removes only this occurrence from bookable availability. Existing appointments and other weekly dates remain scheduled. For shortened duty, close the old block and add a replacement time block on that date.

Open a closed block and choose **Reopen for bookings** to make its available times bookable again. An overlapping open block must be resolved before reopening.

### Staff-assisted walk-ins

Use **Search appointments** on **Today’s Appointments** or **Clinical Intake** to search the current queue by reference code, patient name, appointment date, or appointment time. Search ignores letter case and supports the displayed 12-hour time and the 24-hour clock.

On the patient **Appointments** page, **Search appointments** matches reference codes, facility names, doctor names, dates, and times. Search works with the status filter and covers the full appointment list before pagination.

From the staff Dashboard, select **Register Walk-in** in the Create Appointment card. Search the facility patient list, use the patient’s existing online account details, or register a first-time patient without a login. Choose an available same-day time and give the patient the reference, facility, and time from the confirmation notice. The visit starts pending. The facility appointment register and Today’s Appointments cards label it **Walk-in**. After confirmation, the existing Clinical Intake and Today’s Appointments queues carry the visit to the nurse and assigned doctor.

Sign-in resumes saved links within the account's portal. Root accounts can also resume facility portal links. The staff appointment form clears its unsaved-changes warning after a successful save.

Appointment Changes reports whether another participant still needs to respond or the replacement is confirmed. Patients and facility users can open the replacement from the accepted proposal.

In **Schedules → Add Calendar Slot**, choose **Physician on duty only** for calendar coverage. Add a separate bookable block using appointment minutes or patient capacity. In **Appointments → Pending**, optional visit instructions can be entered when confirming a booking. The patient sees them in **Plan Your Visit**.

The Weekly Duty Presets panel groups active patterns by doctor, follows the calendar's doctor filter, and can be collapsed to show more of the calendar.

# Schedule patient preview

In Schedules or My Schedule, hover or keyboard-focus a dated time block to preview its active patients above the calendar. The preview shows name, appointment time, reference, and status. Press Escape to dismiss it. Select the block to review the same patient list in its details dialog on touch devices. Doctor access remains limited to their own time blocks. See ADR 0150 for scope and authorization.

# Care flow progress

In **Clinical Intake**, use **Mark arrived** for a patient who has reached reception, then record vitals. The filters separate **Arrival not recorded**, **Awaiting intake**, and **Ready for doctor**. Administrators can also mark arrival from today's appointment queue; doctors see the reception state without changing it. Confirmation alone does not establish arrival.

Facility dashboards link to today's pending requests and intake work using existing dashboard counts. Patient and facility appointment details show a **Visit timeline** of recorded milestones only. Referral cards identify the next approval or destination-booking step; acceptance does not imply a destination appointment is confirmed.

For recurring duty changes, select **Review changes**, compare current and proposed days/hours and the effective date, then **Save weekly changes**. Existing bookings retain their original times. Facility switching no longer waits for an artificial delay. Intake supports clear filters and retry; dashboard failures show retry instead of silently failing.

Existing rescheduling consent, booking conflict checks, notifications, root audit history, and role boundaries are reused. Apply the additive arrival migration before running the updated API. See [ADR 0154](../../docs/adr/0154-care-flow-progress.md).

## Privacy and browser storage

The shared essential-storage notice links to the existing `/privacy` page and dismisses for the current tab. Dismissal is informational, not consent. Privacy requests reuse `/contact`; the operator must verify its support mailbox and publish controller/contact details and an approved retention policy before treating the notice as complete. See [ADR 0155](../../docs/adr/0155-privacy-notice-and-operational-retention.md).

The shared intake and consultation vitals form accepts decimal temperatures (for example, 36.7°C) without rounding to whole degrees. See [ADR 0156](../../docs/adr/0156-decimal-vitals-temperature.md) for the required database migration.

Patients can filter visits by date range, status and visit type and sort by schedule, last update or doctor surname. Referral appointment and doctor selectors support text search. Accepted cross-facility referrals can check the original appointment time against the receiving doctor's available slots.

The daily queue explains consultation prerequisites and reception check-in status. Clinical intake confirms saved vitals and refreshes the queue. Booking refreshes available times after a conflict while preserving the form, and the root calendar distinguishes a failed request from an empty month.

Access tokens are held in memory. Reloading the portal restores the session through the existing HttpOnly refresh cookie. A successful sign-out or password reset revokes previously issued access tokens. See [ADR 0119](../../docs/adr/0119-rotating-refresh-tokens-and-remembered-sessions.md).

When the selected clinician has no bookable times on a date, patient booking offers the next available date within the booking window.
Refreshing availability for the same facility, doctor, and date keeps the selected time visible while the request is pending. A date-only preference does not trigger an unavailable-time warning.
