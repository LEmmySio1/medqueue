# ADR 0036: Use Tailwind Utilities For Web Styling

**Status:** Accepted

## Context

The web application accumulated page- and component-specific selectors in a single global stylesheet. This obscures ownership and makes small visual changes risky.

## Decision

Every web page and reusable component expresses layout, presentation, responsive behavior, and interaction states with Tailwind utility classes. Use arbitrary-value, data-attribute, pseudo-element, and pseudo-state variants where a component needs a precise value or state that is not represented by a standard utility. Do not add CSS/SCSS modules. The global `src/app.css` imports Tailwind and retains the existing ink, clinical teal, mint, and semantic status palette, accessible base defaults, and intentional cross-component primitives. The legacy `src/styles` layer remains removed.

UI and icon choices must express a modern, precise, calm medical product. Text, icons, controls, and focus states must remain legible against their actual surfaces. Repeated interaction patterns should become shared components when their behavior and accessibility contract match; endpoint selection and patient or facility authorization stay explicit at the call site.

## Consequences

Visual ownership is discoverable in each component's utility classes, and local changes are less likely to affect unrelated screens. `CareDirectorySearch` owns the patient-only doctor/facility Find Care interaction. Operational Search now has distinct role-specific categories but reuses the same searchable-dropdown and modal primitives and interaction conventions. `PatientDashboardLayout` shares the patient header, navigation, account menu, and sign-out overlay across patient pages. Tailwind is compiled during the Vite build, so the browser no longer needs an uncompiled utility runtime.

The shared patient header reuses the public MedQueue "M" brand mark and Connected Care Network slogan. The brand links to patient home, stays visible beside the account menu on mobile, and moves the greeting out of the tightest layouts. Tailwind utilities own the mark treatment and responsive placement; no API or database rollout is required for this header change.

The operational `/admin/search` endpoint requires an active authorized facility and applies the role/category matrix before searching appointments, patients, doctors, nurses, or staff. The operational Search page narrows doctor choices to Patients and Appointments; administrators additionally receive Doctors. Patient and doctor result cards include their available profile photo alongside the privacy-minimized summary. Uploaded photos are fetched with the active session and are accessible only to their owner, root, or an operational user who shares a facility with the pictured patient or clinician. Patient summaries include only names and appointment count/last date at that facility; full patient details remain separately authorized. Doctor, nurse, and staff results require active assignment to the selected facility. No database migration is needed, but API and web deployments must roll out together because the endpoint contract changed from doctor/facility search to facility-scoped operational search.

The facility switcher is an intentional exception to automatic popup placement: it requests right alignment so its menu stays anchored to the header edge, while Tailwind utilities own responsive trigger sizing.

The admin, root, and patient primary navigation links pair their text with compact Tabler icons through the shared NavigationIcon component, preserving a consistent operational visual language. All data listings use the same `slate-200` table, header, and cell grid treatment so table borders remain visually coherent within the shared white card surface.

## Verification

After this styling migration, run the web production build and a focused Prettier check over changed source and documentation. Confirm no `*.module.scss` imports or files remain under `apps/web/src`, then visually verify shared dropdowns, dialogs, the account menu, facility switcher, patient shell, dashboard panels, daily appointment cards, and `/explore` at desktop and mobile widths. No API or database rollout is required.
After adding the patient header branding, the web production build, focused `PatientDashboardLayout` lint, changed-file Prettier check, and `git diff --check` pass. The project-wide formatting check still reports imported `.agent/` files and was not used to rewrite them.
