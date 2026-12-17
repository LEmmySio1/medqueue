# ADR 0054: Normalize facility types through a lookup table

## Status

Accepted

## Context

The database represents a facility's type with the `facilities.facility_type_id` foreign key to `facility_types`, replacing the former `facility_type` enum column. API schema and raw directory/report queries must match that relationship. The web experience still needs the readable type name rather than an internal numeric key.

## Decision

Model `facilityTypeId` as a required smallint foreign key in Drizzle and retain the `facility_types` lookup table in the API schema. The migration first creates the six standard display-name lookup rows and backfills every facility from its legacy enum value before enforcing the foreign key and retiring the enum column. `FacilityTypesSeed` reruns safely by adding only missing standard names, and seeded demo facilities resolve those names to lookup IDs before inserting. Directory and report queries join `facility_types` and expose its name through the existing display fields (`facilityType` and `Type`).

Root users manage the lookup catalog through dedicated root-only endpoints. The catalog list returns each type's description and current facility usage count, and creation validates a normalized display name before insertion.

## Consequences

Clients continue to render a readable facility type without database-specific knowledge. Facility creation and updates must supply a valid `facilityTypeId`; no API path may query the retired `facility_type` column.

The root Facility Types page is the supported operational view for adding lookup values. It never infers an active facility context, and its displayed usage count is informational rather than an authorization control.
