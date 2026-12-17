# 0148. Show deployment status in the root portal

The App version card uses the deployment checker’s last successful commit as the release identifier. During a rollout it keeps that version visible and shows the target commit separately. The checker marks a release successful after migration, activation, and the production health check.

The root-only deployment endpoint reads the checker’s private snapshot and returns short commit IDs and state. It treats a failed check or a snapshot older than the 45-minute service timeout as unavailable. A readable last successful commit stays visible while the checker is unavailable.

Deployment and system metrics use independent requests so either can update if the other is unavailable. Each polls 15 seconds after its previous request finishes while the tab is visible. Returning to the tab or regaining network connectivity triggers a check. The browser bypasses its HTTP cache for both reads and cancels them when leaving System Status. Polling also detects heartbeat expiry and deployment changes when no realtime event arrives. The standard deployment can use the existing private status file under the shared service account.

System Status groups the information in reading order. A full-width account presence card shows role totals and the heartbeat window. Four metric cards below it form a single row when the workspace is wide enough, followed by the App version card. If a metrics refresh fails, the page labels any retained readings as the last available values while the deployment card continues its independent polling.

The optional portal page header supplies its own bottom spacing. The monitoring panels are spaced separately so hiding the header removes its entire layout footprint.
