# Roll out clinical encryption to existing production data

## Why

The encryption/backfill implementation and development verification are complete, but production data conversion, recoverable backup evidence, and coordinated deployment have not been performed. These operator tasks must remain visible independently of the completed development change.

## What Changes

- Deploy a reviewed release containing the file-key and hardened backfill tooling.
- Provision persistent recoverable production keys and verify protected database recovery.
- Execute the documented maintenance, preflight, conversion, independent verification, and restart procedure.
- Record privacy-safe operational evidence before declaring production rollout complete.

## Capabilities

### New Capabilities

None. This is an operational rollout of existing contracts.

### Modified Capabilities

None. Follow the current `clinical-encryption`, `clinical-backfill`, and `deployment-data` specs without changing their software behavior. `skip_specs: true` marks this as operational work with no duplicate requirement delta.

## Impact

Production deployment, database values/audit timestamps, persistent key permissions, backup/recovery, and API/worker coordination. No production operation is authorized merely by archiving the preceding development change. The operator tasks were transferred from section 4 of `document-project-and-harden-clinical-backfill`; none is claimed complete.
