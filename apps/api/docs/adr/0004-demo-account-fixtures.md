# ADR 0004: Standardize Local Demo Account Fixtures

## Status

Accepted

## Decision

`DemoDataSeed` creates local-only accounts with `DEMO_SEED_PASSWORD` (at least 12 characters), hashed before persistence. It creates two named organizations and five named facilities, each with a reserved `.test` contact address. The fixed directory contains 100 patients, 20 doctors, 40 nurses, five administrators, and five staff members. Doctors receive one active facility assignment and some receive a second distinct assignment. It uses `NameHelper.RandomFirstName` and `NameHelper.RandomLastName` from `@medqueue/utils` for synthetic person names and creates DiceBear initials avatar URLs from synthetic seed values.

`AppointmentSeed` creates 30 pending, confirmed, or ongoing appointments per eligible facility: 10 dated yesterday, 10 dated today, and 10 distributed over the next 30 days. It does not create older historical appointments.

The seed remains idempotent, transaction-safe, production-blocked, and silent about the password in logs.

## Verification

Run `pnpm --filter @medqueue/api db:seed` against a local development database and verify generated users have a name, avatar URL, and a password hash that validates the configured demo password.

When the root account is absent, set `ROOT_SEED_PASSWORD` to a unique password of at least 12 characters in the API environment before running a baseline or development seed. Existing root credentials require a separate password rotation.
