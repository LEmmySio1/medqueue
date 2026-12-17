# ADR 0008: Seed the Philippine administrative directory in foreign-key order

**Status:** Accepted

## Context

The API includes bundled Philippine region, province, municipality, and barangay directories. These records form a strict parent-child hierarchy, and the barangay dataset alone contains more records than a single PostgreSQL insert can safely parameterize.

## Decision

`PhilippinesSeed` reads the four JSON files, verifies that every child record references a parent in its source directory, and inserts records in this order: regions, provinces, municipalities, then barangays. The complete operation runs inside one transaction. Inserts are batched to 1,000 records and use the table primary key as the conflict target, preserving existing directory rows on reruns.

## Consequences

Foreign-key failures caused by malformed bundled data are detected before database writes, and a database failure rolls back every directory batch. `db:seed` now includes 43,779 Philippine administrative records before application demo data. The seed requires migrations to have created all four tables before it runs.
