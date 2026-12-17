# ADR 0113: Complete demo appointment fixtures and root presence visibility

## Context

Development data must exercise the complete appointment workflow without relying on real records. The previous fixture generator did not guarantee a patient history, completion outcomes, vital signs, cancellation context, or rescheduled examples. Root system status also counted active roots in the API response but omitted that role from the account-presence breakdown.

## Decision

Seed one to five appointments for every development patient. Each patient's appointments use non-repeating workflow states, while the complete fixture set covers pending, confirmed, ongoing, completed, and cancelled records. Confirmed, ongoing, and completed appointments receive realistic vital signs; every completed appointment gets a synthetic outcome; and every cancelled appointment has a specific reason and cancellation timestamp. Mark one to five pending records as rescheduled and supply an explicit scheduling reason.

Announcement fixtures remain development-only and use their shared Lorem Ipsum paragraph generator. News, advisory, event, and emergency examples include a safe HTTPS illustrative image and multi-paragraph blog-style content. The emergency fixture remains clearly marked as simulated and does not describe a live incident.

The root system-status page displays the existing heartbeat-derived `root` count as **Root users** beside the other active roles. Active account presence is the first status panel, followed by active users, database capacity, application disk usage, and application RAM usage. Disk usage covers the API and web deployment directories, while RAM is the API process footprint because static web assets execute in visitors’ browsers. The endpoint remains database-wide and root-only; it returns only aggregate counts, never account identities or host-wide capacity.

## Consequences

Fresh development databases provide complete patient-facing and clinical-intake examples, while seed reruns remain idempotent through the existing `APPT` reference prefix. Root monitoring shows active root-account presence without expanding the monitoring API’s privacy scope. The fixtures remain unsuitable for production and contain no real patient data.
