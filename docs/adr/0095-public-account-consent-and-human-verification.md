# ADR 0095: Protect public account entry with consent and internal verification

**Status:** Accepted

## Decision

Public registration requires an affirmative acceptance of the public User Agreement and Privacy Policy, with both documents available at stable public routes. Registration also requires a repeated password and a short-lived server-signed arithmetic challenge.

New patient accounts begin with an incomplete profile. On first sign-in, the patient portal permits only the profile editor until the required profile is saved; existing accounts are treated as complete during migration.

The challenge is generated and verified by the API, signed with `CAPTCHA_SECRET` (falling back to `JWT_SECRET` only for backwards-compatible local configuration), expires after five minutes, and is not stored with patient data. It avoids third-party CAPTCHA integrations and their associated disclosure of user activity, IP addresses, or verification tokens.

## Consequences

Public account creation rejects missing, expired, or invalid challenges. Docker deployments must set a distinct `CAPTCHA_SECRET`. The internal challenge is a baseline automated-submission control; deployments with higher abuse risk should add a separately reviewed rate-limiting and anti-abuse layer.
