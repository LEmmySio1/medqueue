# ADR 0155: Privacy notice and operational retention

Status: Accepted for implementation; operator policy approval remains outstanding.

## Scope and findings

The existing `/privacy` page, registration links, Contact Us route, role/facility checks, encrypted clinical narratives, and HttpOnly refresh cookie are reused. This review does not establish legal compliance or verify deployed configuration. No patient records, credentials, or sample application data are added.

The previous request logger emitted full query strings; audit metadata accepted free-text `reason` and `subject`; the expiry worker logged individual visit details and raw failures. Remove those outputs and keep aggregate worker counts and structured audit identifiers. Existing historical logs are not automatically rewritten: restrict access and arrange an approved review/redaction of prior logs and backups without exposing their contents or destroying required evidence.

## Decisions

- Reuse the shared Notice for one dismissible essential-storage explanation per browser tab. Dismissal is not consent. No consent manager or optional tracking is added. Future nonessential tracking requires a separate legal assessment and appropriate controls before activation.
- Expand the existing privacy notice with rights, storage, service providers, and actual retention behavior. Reuse Contact Us for initial routing; do not solicit clinical details there. Keep identity verification and record disclosure with authorized care teams.
- Run existing realtime cleanup at startup and hourly, independent of realtime subscription settings. One process never overlaps runs. Failed runs retry with generic logs. Each run removes at most 5,000 expired realtime rows and clears at most 5,000 expired refresh-token hashes. Recheck expiry at mutation time so a renewed token is preserved. Multiple API instances may safely repeat this idempotent work.
- New realtime events default to 24 hours; finite configuration is clamped to 1–168 hours, invalid values fall back to 24. Existing events retain their original expiry. Expired tokens are rejected by authentication even before cleanup. A backlog or outage can delay physical deletion; monitor cleanup failures and expired-row counts.
- Do not invent clinical retention periods or implement automatic destruction of medical records, attachments, audit evidence, or backups.

## Release requirements owned by the operating organization

1. Publish the legal controller identity, representative/privacy contact, and approved processing bases for each purpose. The user requested reuse of Contact Us but did not supply these details. Verify its configured support mailbox and response workflow. The current notice remains incomplete until these are supplied.
2. Approve a retention/disposal schedule for clinical records, accounts, referrals, files, notifications, audit logs, email, proxy logs, and backups. Specify purpose, retention trigger, period, legal holds, responsible owner, deletion/anonymization method, and restore handling. Soft deletion is not erasure.
3. Confirm controller/processor responsibilities, service-provider agreements, hosting and transfer locations, Google Fonts requests, and any deployment-injected analytics. Repository inspection cannot verify proxy or hosting trackers.
4. Assign privacy/security responsibility, assess registration obligations, complete a privacy impact assessment, and document identity-verified rights handling and incident escalation. Assess the applicable breach-notification threshold and deadline promptly; not every incident has the same notification requirement.
5. Verify production TLS, Secure cookies, allowed origins, key/backup access, account assignments, and restoration procedures. Remove demo credentials from operational use. Review local-storage session-token exposure in the wider XSS/security assessment; this change does not redesign authentication.

## Retention matrix

| Record                             | Implemented rule                               | Remaining decision                                    |
| ---------------------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| Realtime invalidations             | Expiry plus bounded hourly cleanup             | Capacity/backlog monitoring                           |
| Refresh-token hashes               | Expiry rejection plus bounded hourly cleanup   | Deployment session-lifetime approval                  |
| Browser notice preference          | Tab session storage                            | None; not a consent record                            |
| Clinical records and attachments   | Existing authorized access; no automatic purge | Approved medical record schedule and legal holds      |
| Audit logs, notifications, backups | Existing storage; no new purge                 | Approved retention/disposal and historical log review |

## Validation and rollout

Focused tests cover audit redaction, aggregate worker logging, cleanup failure retry, non-overlap, and shutdown. Deploy through the existing backup/release process. No schema migration is required; no live database was altered during this change. Check expired-row counts after startup and monitor generic cleanup errors. Review and approve the notice before using this as a completed public privacy statement.

## Sources

- [NPC right to be informed](https://privacy.gov.ph/the-right-to-be-informed/): notice contents include controller contacts, purposes, processing basis, recipients, retention, and rights.
- [Data Privacy Act implementing rules](https://privacy.gov.ph/implementing-rules-regulations-data-privacy-act-2012/): retention limitation, security, rights, outsourcing, accountability, and conditional breach notification. Operator review is required; this engineering change is not a legal certification.
