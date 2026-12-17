# ADR 0158: Expiry closes linked work, Manila calendar, single-use captcha

Status: Accepted (2026-12-05)

## Context

The overnight expiry worker cancelled stale visits but left pending referrals and relocations open, told nobody, and picked the calendar day from the `TIMEZONE` variable (default UTC). Captcha challenges were reusable, the contact limit was keyed by IP (identical behind the proxy), and announcement HTML was sanitized with regexes that could be bypassed.

## Decision

- The expiry worker runs in one transaction. For each expired visit it cancels pending referrals (event `source-cancelled`, null actor) and pending relocations, notifies the patient and the receiving doctor, and writes a facility live event. An arrived but unseen visit gets the reason `Arrived but not seen`.
- The expiry day is always Asia/Manila; `TIMEZONE` is ignored.
- Registration and contact use `consumeCaptcha`; the contact limit is per sender email plus a global cap.
- Announcement HTML is rebuilt from an allowlist (tags, per-tag attributes, decoded-scheme link check, escaped text).
- Root can edit facility contact and hours; nurses can read their own paired schedules.

## Consequences

Notices and events carry no names or clinical text. Single-process in-memory captcha and rate state is lost on restart. Callers must request a fresh captcha challenge after every submit.
