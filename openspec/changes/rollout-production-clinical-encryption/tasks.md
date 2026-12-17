# Pending production rollout

Transferred from section 4 of the completed development change. Transfer is not completion.

- [ ] 1. Confirm the reviewed release, deployment target/schema, maintenance window, persistent key IDs/paths, and service-account read permissions.
- [ ] 2. Create protected database/key recovery copies and rehearse restoration into an isolated target.
- [ ] 3. Stop old API/worker/seed/manual writers and run the new production preflight through a direct/session-pooled connection.
- [ ] 4. Apply with both prerequisite acknowledgements, independently verify zero remaining candidates, and start updated API/worker versions together.
- [ ] 5. Verify authorized clinical reads/reports, confirm recovery retention, and record privacy-safe completion evidence before archiving.
