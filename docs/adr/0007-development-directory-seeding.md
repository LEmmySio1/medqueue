# ADR 0007: Seed a local development healthcare directory transactionally

**Status:** Accepted

## Context

Local dashboard and API work needs a representative directory of organizations, facilities, workers, and patients. Individually seeded rows can leave invalid user/person relationships or facility assignments after an interrupted run, and exposing fixed sample credentials is inappropriate.

## Decision

The API `db:seed` workflow seeds roles, countries, the Philippine administrative directory, standard facility types, and common doctor specializations before creating development accounts and sample records. The demo directory uses a transaction to create three organizations with randomized facility counts, plus a random population of 100–200 users across the `admin`, `doctor`, `nurse`, `staff`, and `patient` roles. Each role occurs at least once so the directory supports all portal workflows.

Every seeded account receives a unique person record and role assignment. Its city and province are selected as a linked pair from the bundled municipality and province directories; facilities use the same relationship. Its avatar URL uses the public local `/api/avatars/initials?seed=...` generator rather than an external service. Administrators, nurses, and staff receive an active `staff_facilities` assignment; doctors receive an active `doctor_facilities` assignment and a seeded specialization, with roughly one in three doctors receiving a second distinct facility assignment to exercise multi-facility workflows. A marker email makes the directory seed idempotent. Generated passwords are hashed and never logged or documented.

After the directory exists, `DoctorScheduleSeed` derives rows from active doctor-facility assignments. It generates mostly 2–5 consecutive-day blocks, morning starts around 07:00–09:00 or afternoon starts around 15:00–17:00, and capacities from 5–15 slots. `AppointmentSeed` then creates 200 current or future pending, confirmed, or ongoing appointments for each active facility with an active doctor assignment through 31 December 2026, randomly marking approximately one quarter as follow-up visits. Each appointment includes one synthetic, detailed, non-identifying patient complaint to exercise authorized complaint displays without introducing real patient data. `HistoricalAppointmentSeed` follows with 7,000 completed, cancelled, pending, or confirmed appointments distributed across eligible facilities from 2020 through 2027. Every completed historical appointment has one outcome and one earlier same-day vital-sign record; pending and confirmed appointments have no clinical artifacts. `NotificationSeed` then posts one facility-scoped, non-clinical inbox notification for each seeded appointment queue through the standard notification service, which creates the matching invalidation-only realtime outbox entry. It never posts one notification for every synthetic appointment, and its independent marker lets a rerun repair an interrupted notification stage.

## Consequences

The seed is safe to rerun against a local development database and rolls back all directory rows if any relationship cannot be created. It skips demo data and both appointment stages when `NODE_ENV=production` and is not a production provisioning mechanism. The local administrator and demo accounts use the fixed development-only password `123456`, stored only as a hash and never logged. The runner traverses nested error causes and logs the failed stage plus safe database code, constraint, and column metadata, but redacts raw database details. Run `pnpm --filter @medqueue/api db:seed` only after migrations have been applied.

The orchestrator emits a safe start/completed message and elapsed milliseconds for every stage, making long-running seed progress visible without exposing sensitive values or raw database errors.
