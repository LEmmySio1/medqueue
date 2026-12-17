# ADR 0122: Network directory pagination and seed profiles

## Status

Accepted

## Context

The public and patient portals share a facility-network card view. Returning the whole directory makes that view unsuitable for realistic network sizes. The application also needs a repeatable, disposable dataset for pagination and operational-load checks without allowing synthetic healthcare data in production setup.

## Decision

`GET /api/public/network` accepts bounded `page` and `pageSize` values and returns `{ items, page, pageSize, total, hasMore }`. The shared card view uses an `IntersectionObserver` sentinel to request the next 24-record page. The patient portal sends its own city as an ordering hint; the API applies that city priority before paging, while public visitors receive the standard alphabetic order.

Two entry points are separate from the existing demo seed:

- `production-seeder.ts` runs only the approved reference, template, and root-administrator seeds.
- `heavy-load-seeder.ts` is blocked when `NODE_ENV=production` and creates a marked, synthetic load-test dataset. It creates 20–30 organizations and assigns 1,000–1,599 facilities round-robin across them, while producing the workforce, patient, 100,000–199,999 appointments, and announcement ranges in batches. It provisions every new facility with its protected template assignments and distributes active nurse/staff operators across the complete facility list using the operators' global position, rather than resetting the facility position at each database batch. Organization, facility, and person locations come from valid joined Philippine province, municipality, and barangay reference rows. Exactly 25% of generated appointments are confirmed future visits. The appointment status enum has no `rescheduled` member, so rescheduled fixtures are confirmed appointments with a non-empty `rescheduleReason`; cancelled fixtures always have `cancelReason`, and ongoing and completed fixtures always have vitals.

## Consequences

Network browsing remains responsive at thousands of facilities without exposing additional directory fields. City preference stays stable across page boundaries. The heavy fixture must only target a disposable database; its idempotency marker prevents accidental duplicate bulk inserts, and normal development seeding remains small and fast.

The directory’s clinical facility cards link to privacy-safe facility profiles. Public visitors use `/our-network/facility/:facilityId` and the public API route; patients use `/patient/our-network/facility/:facilityId`, which preserves the patient guard and appointment handoff. Both profiles expose only active-facility contact, hours, and active-doctor specialization data.
