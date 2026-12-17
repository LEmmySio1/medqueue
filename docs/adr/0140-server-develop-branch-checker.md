# ADR 0140: Poll develop and deploy from the Linux server

## Status

Accepted

## Context

The operator cannot access GitHub repository settings to register runners or
configure webhooks. The Linux server has a `develop` checkout at
`/home/naviciroel/medqueue-repo` with unattended repository read access. It needs
to detect changes without depending on a workstation or exposing inbound ports.

## Decision

A systemd timer invokes an installed Python checker every minute as
`naviciroel`. The checker uses `git ls-remote` for `refs/heads/develop`, compares
the result with both the preceding observed remote commit and the local HEAD,
and atomically records the result in an account-private JSON file. Git commands
are noninteractive and time limited. Logs contain commit IDs and sanitized
errors, with no remote URLs, credentials, application data, or Git stderr.

The installed checker is separate from the checkout, so fetched application
changes cannot silently replace the monitoring implementation. The service
uses existing account authentication and requires no repository settings access.
The checker invokes an installed deployment executable for commits that have
not deployed successfully. The operator explicitly selected automatic builds,
runtime package installation, database backups and migrations, and deployment.
The pipeline pulls only the observed commit, runs API/web unit suites, builds
the portable release, and prepares runtime packages outside the live directory.
It refuses dirty checkouts and tracked API/web environment-file deletions.

All deployment backups are timestamped under `~/medqueue-backup`, including
verified environment copies, the previous runtime, and a custom-format database
dump checked with `pg_restore --list`. Backups finish before stopping PM2,
migrating, or replacing live files. Live API/web `.env*` files are excluded from
deployment and rollback, and their contents are checked before activation.
Missing environment files are restored from that run's backup before activation,
during rollback, and on preparation failure. Recovery verifies copied contents
and never overwrites an existing environment file.
API mutable data, encryption keys, and uploads stay in place.

The pipeline stops the API and expiry worker, applies API migrations, copies
the prepared files, and starts the canonical PM2 processes. API health and both
process statuses must pass before recording `deployed_commit`. Migration
failures require operator recovery; activation failures restore application
files but do not reverse schema changes. Automated migrations must therefore
remain backward compatible. Seeds and encryption backfills stay manual.

## Consequences

Operators can inspect the timer, journal, and status JSON for updates or failed
authentication. Polling continues after reboots, with no inbound webhook or
outbound user notifications. Failed releases retry after ten minutes, including
when pulling succeeded but deployment did not. Web lint has existing failures
and is not used as a release gate; unit suites and release generation are gates.
A failed check
retains previous commit information but explicitly marks it stale with an error
status. Credentials must remain valid for unattended polling. Backup retention
and full recovery drills require explicit operation; no backups are auto-deleted.
