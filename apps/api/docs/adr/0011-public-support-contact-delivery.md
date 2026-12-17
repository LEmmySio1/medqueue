# 0011: Public support contact delivery

## Context

The public portal needs a support form without publishing a recipient address or allowing unbounded anonymous message delivery.

## Decision

`POST /api/public/contact` validates bounded contact fields, requires a one-time server-signed human-verification answer, sends solely to `SUPPORT_EMAIL`, and uses the supplied address only as the transactional email reply-to address. The endpoint has an in-memory three-request-per-IP, 15-minute limit and a silent honeypot response. `SUPPORT_EMAIL`, Resend credentials, and the sender address stay server-side.

## Consequences

No database migration or patient data access is involved. Multi-instance deployments should place an edge rate limit in front of the API because the application limit is process-local. Email delivery returns a deliberate unavailable response when support mail is not configured.
