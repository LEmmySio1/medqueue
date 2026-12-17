# ADR 0136: API clinical field encryption with external key files

Date: 2026-10-28

## Context

Clinical narratives currently persist as plaintext text columns. The API uses both Drizzle and raw SQL, including JSON report aggregates. Storage encryption alone does not conceal these values in SQL dumps. Operators requested a persistent repository-root `secrets/crypto.txt` referenced by an API environment variable.

## Decision

Use Node's AES-256-GCM with a cryptographically random 32-byte key, fresh 12-byte nonce per value, 16-byte tag, and a versioned envelope carrying the key ID. Authenticate the envelope header and table/column context. Encrypt appointment complaints, notes, cancellation/rescheduling reasons, diagnoses, prescriptions, and allergies. Preserve existing text SQL types and public response contracts. Decryption remains behind existing patient, facility, and root authorization boundaries.

Drizzle custom columns encrypt writes and decrypt reads across models, seeds, and transactions. Explicit raw SQL writes encrypt parameters; explicit portal/report result decoding handles both rows and nested JSON. No global PostgreSQL parser or browser key access is introduced. Numeric vitals, identities/contact fields, files, notifications, and search indexes remain outside this initial scope. Ciphertext prevents normal SQL text search and is not bound to individual row IDs.

Read the key once per process from `DATA_ENCRYPTION_KEY_FILE`; require exactly 64 hexadecimal characters. Create files exclusively without overwriting. Ignore `secrets/` in Git and Docker contexts, mount files read-only in Compose, and provision production keys separately from bundles. Startup validates key access. Previous key files allow deliberate rotation and recovery. Suppress SQL parameter logging and raw database errors; send API responses with `Cache-Control: no-store`.

## Rollout and consequences

Legacy plaintext reads remain supported while a dry-run-first migration authenticates ciphertext and encrypts plaintext using row locks and batches of 100. An explicit `--apply` enables writes; `--rotate` rewrites with the active key. Stop outdated writers and verify protected backups and keys before applying. Reruns are resumable; the existing audit trigger advances `updated_at`. No SQL migration is required. Old application code cannot read encrypted records.

File ownership and recovery copies are operational responsibilities. A lost key makes its ciphertext unrecoverable; an API compromise can expose authorized plaintext. Old backups and WAL may retain plaintext. Full disk/backup encryption, TLS, least privilege, authorization, and retention controls remain necessary. Tests cover random nonces, Unicode/empty values, persistence, tampering, wrong keys, context substitution, rotation, and synthetic PostgreSQL ORM/raw/JSON read paths.

Standalone production bundles include a key-generation script, `npm run crypto:keygen`, and a deployment environment example using `./secrets/crypto.txt` relative to the deployed API directory. Operators create or securely provision this file separately; no cloud key service is required. Preserve the key and environment across bundle replacements. A fresh environment should use its own key; an encrypted database transfer requires retaining the original key and ID until a controlled rotation completes.
