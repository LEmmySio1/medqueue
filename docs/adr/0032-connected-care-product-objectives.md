# ADR 0032: Establish Connected Care Product Objectives

**Status:** Accepted

## Context

MedQueue Flow's public language previously focused on appointment operations without stating the intended network-level direction. The product needs clear objectives for patient discovery, referral coordination, and capacity visibility while preserving the existing authorization and privacy boundaries.

## Decision

Use the following objectives as the durable product direction:

- Build a connected healthcare directory spanning hospitals, rural health units (RHUs), barangay clinics, and other providers so patients can discover appropriate specialists and services across institutions.
- Deliver referral management that helps doctors and health workers create, track, and manage patient handoffs from primary care to higher-level facilities.
- Give authorized staff timely network-wide visibility of appointment availability and capacity so they can plan access and coordinate care.

Public pages may communicate this direction using clear, patient-centered language. They must frame it as product direction and must not claim a capability is implemented until the corresponding authorized workflow and API support exist.

## Consequences

The public Home, Login, and Care Account Registration pages describe connected discovery, referrals, and capacity as the purpose of MedQueue Flow. This copy-only change does not add a directory, referral API, cross-facility access, or any new authorization. Future implementation must preserve the existing facility-scoped and patient-scoped controls, with separate API, database, and rollout decisions where required.

Home now links to a public `/explore` page. Its parallax layers are decorative, client-side, and disabled for reduced-motion users. The page separates implemented patient search/booking/profile and authorized facility operations from referral and network-capacity goals that are not yet available. It makes no API request, adds no database migration, and does not widen authorization.

## Verification

Review public copy for alignment with all three objectives and confirm it does not expose facility or patient data. Run the web TypeScript check and production build.
The Explore page passes the web production build, focused lint, changed-file Prettier check, and `git diff --check`. Reduced-motion styling is implemented in CSS and the scroll listener is skipped when that preference is active.

## Implementation update: same-facility referrals

ADR 0130 implements a limited same-facility doctor referral and dual-acceptance appointment handoff. It does not implement cross-facility referrals or network-wide capacity coordination. The original objectives remain broader product direction.
