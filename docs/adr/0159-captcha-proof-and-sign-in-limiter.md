# ADR 0159: Signed captcha proof and per-email sign-in limiter

Status: Accepted (2026-12-05)

## Context

The human-verification token was readable by the browser and carried the answer, and sign-in had no attempt limit. Public traffic reaches the API through cloudflared and Nginx, so `req.ip` is the same for everyone and cannot key a limit.

## Decision

- The challenge token is HMAC-signed with `CAPTCHA_SECRET` (fallback `JWT_SECRET`) and carries a keyed proof of the answer, never the answer. A token dies after 3 wrong answers or one correct one and expires after 5 minutes. Answers are 1-4 digits. The API refuses to start when neither secret is set (presence check only).
- Failed sign-ins are counted per normalized (trimmed, lower-case) email: 5 failures in 15 minutes lock that email for 15 minutes with 429, `Retry-After` and one generic message for every email, known or not, even for a correct password. A success clears the counter. Unknown emails still pay a bcrypt comparison. Oversized emails are rejected without being stored. Change-password limits wrong current-password attempts per user id the same way. Root step-up password checks use a per-root-user limiter.
- A rotated-away refresh cookie gets 401 without a clearing header, so a losing tab cannot erase the winner's cookie.

## Consequences

Counters live in API process memory (single process; they reset on restart; a multi-instance deployment needs a shared store). Anyone who knows an email can lock it for 15 minutes (accepted, SEC-08). Registration and contact have no global rate cap beyond captcha and the contact per-email cap (known issue, SEC-09).

## Migration and rollout

No migration. Deploys keep the server's existing `.env`, so confirm by hand that `CAPTCHA_SECRET` or `JWT_SECRET` is set in `apps/api/.env` before deploying: the API now refuses to start without one. Deploy the API with `CAPTCHA_SECRET` or `JWT_SECRET` set. Rollback: revert the API; tokens issued before the change fail verification and users reload the form.
