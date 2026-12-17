# ADR 0066: Run overdue appointment expiry as a standalone worker

## Status

Accepted. Superseded in part by ADR 0158: the worker always uses the Asia/Manila calendar and ignores `TIMEZONE`; it also closes linked referrals and relocations.

## Context

Pending and confirmed appointments scheduled before the current operational calendar date need deterministic closure even when no facility user is viewing them. An exact-yesterday selection leaves older active records stranded if the worker was stopped or unavailable. The API originally read its `TIMEZONE` environment setting, defaulting to `UTC` (superseded by ADR 0158: Asia/Manila always). Appointments scheduled today remain actionable. This task must run independently of the HTTP API so it can be hosted in another terminal, process, session, or worker service.

## Decision

The API provides a standalone appointment-expiry process. It performs a check at startup and every five minutes by default; `APPOINTMENT_EXPIRY_INTERVAL_MS` allows an operator to choose a whole-number interval of at least one second.

One atomic PostgreSQL statement selects non-deleted appointments in `pending` or `confirmed` state whose appointment date is before today according to the validated API `TIMEZONE` IANA setting, locks them with `FOR UPDATE SKIP LOCKED`, then cancels them. The timezone is bound as a SQL parameter rather than interpolated into the statement. It writes `Not confirm by Facility` for pending appointments and `No show` for confirmed appointments, together with the cancellation and update timestamps. The statement returns each changed appointment's operational identifier, date, prior status, and reason for terminal reporting, as well as aggregate counts; it never returns patient information for logs.

## Consequences

The process is idempotent: cancelled appointments are not selected by later checks. Multiple worker instances can run against one database without processing the same locked row at once. Failed checks are caught and retried after the configured interval, preserving the worker process through transient database or network failures. Operators must run the worker alongside the API in production; it is deliberately separate so API web-server restarts and worker deployment can be managed independently.
