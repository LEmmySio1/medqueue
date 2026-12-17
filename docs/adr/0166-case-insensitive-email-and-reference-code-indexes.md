# ADR 0166: Case-insensitive email and unique reference-code indexes

Status: Accepted (2026-12-05)

## Decision

- `20261205130000_users_email_lower_unique` creates a unique index on `lower(email_address)`. It is created only when no case-variant duplicates exist; otherwise it skips itself with a NOTICE (which account wins is a product decision; db provides a read-only query that lists them, and nothing is merged automatically). The API lowercases emails on create, looks them up case-insensitively, and maps unique violation 23505 to 409.
- `20261205150000_appointment_reference_code_unique` creates a unique index on `appointments.reference_code` with the same self-skipping pattern. New bookings go through `insertWithReferenceCode`, which retries with a fresh code inside a savepoint when the index rejects one.
- `20261205160000_relocation_note_text` widens `appointment_relocations.note` to text. New relocation notes are encrypted (context `appointment_relocations.note`); reads tolerate legacy plaintext, and the 500-character limit is enforced on the plaintext.

## Details and rollout order

- Email index: sign-in looks up `lower(email_address) = lower($1)` with a deterministic `order by id`; accounts are never merged automatically. If the index is skipped, list the duplicates with the read-only query in the run proposals (`email-case-duplicates.sql`), let a person decide which account keeps the address, rename or retire the others, then replay the migration. Rollback: `drop index users_email_lower_unique`.
- Reference-code index: codes are 10 uppercase hex characters (about 40 bits). Soft-deleted appointments keep their code reserved. Retry happens only on a violation of exactly `appointments_reference_code_unique`, up to 5 attempts, in a savepoint. The build takes a short write lock on `appointments`; apply it in a quiet period. To find duplicates: `select reference_code, count(*) from appointments where reference_code is not null group by 1 having count(*) > 1`. Deploying the API before the index is safe. Rollback: `drop index appointments_reference_code_unique`.
- Relocation notes: old rows stay plaintext until the proposed maintenance-window backfill; apply the migration before the new code, because the encrypted envelope is longer than the old varchar(500) column. `DATA_ENCRYPTION_KEY_FILE` must be set wherever relocation create runs, including tests.
- Older migrations are drizzle-managed and are not replay-safe alone; only the 20261205* migrations are written to be replayed.

## Rollout order

Apply all migrations (each is safe to replay), then deploy the API. If a NOTICE reports a skipped index, resolve the duplicates and re-run that migration. Old rows are not rewritten. Rollback: revert the API; the indexes can stay.
