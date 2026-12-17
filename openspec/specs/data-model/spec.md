# Normalized data and database invariants

## Purpose

Record the reviewed ADR-derived contracts for normalized data and database invariants. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0008-philippine-administrative-directory-seeding.md](../../../docs/adr/0008-philippine-administrative-directory-seeding.md)
- [0026-doctor-profile-normalization.md](../../../docs/adr/0026-doctor-profile-normalization.md)
- [0054-normalized-facility-types.md](../../../docs/adr/0054-normalized-facility-types.md)
- [0068-canonical-philippine-address-fields.md](../../../docs/adr/0068-canonical-philippine-address-fields.md)
- [0069-portal-query-indexes-and-vitals-upsert.md](../../../docs/adr/0069-portal-query-indexes-and-vitals-upsert.md)
- [0135-database-managed-updated-at-timestamps.md](../../../docs/adr/0135-database-managed-updated-at-timestamps.md)

## Requirements

### Requirement: Normalized doctor and facility identity

Doctor identity SHALL resolve through doctors.user_id, users.person_id, and person rather than duplicate doctor-name columns. Facility type SHALL use the facility_types foreign-key lookup and preserve readable type names in directory/report responses.

#### Scenario: Normalized doctor and facility identity

- **WHEN** a directory renders a doctor and facility type
- **THEN** the response uses normalized relationships while preserving the public display contract

### Requirement: Canonical Philippine locality

Person and facility locality SHALL use city_municipality with province and dependent Philippine directory choices. Directory seeding SHALL verify parents, insert regions/provinces/municipalities/barangays in foreign-key order, batch inserts, and preserve existing rows on rerun.

#### Scenario: Canonical Philippine locality

- **WHEN** a locality selector or directory seed processes a child record
- **THEN** only valid parent-child combinations are accepted without duplicating locality columns

### Requirement: Query constraints and authoritative audit time

Query indexes SHALL follow supported equality/order/active-row access patterns, and unique constraints SHALL enforce user identity and one vital record per appointment. Existing duplicates SHALL be resolved deliberately before a uniqueness migration. PostgreSQL updated_at triggers SHALL remain authoritative for every qualifying insert/update, including raw SQL/backfills.

#### Scenario: Query constraints and authoritative audit time

- **WHEN** concurrent intake writes target one appointment
- **THEN** the supported conflict update preserves a single record and the database supplies authoritative audit time
