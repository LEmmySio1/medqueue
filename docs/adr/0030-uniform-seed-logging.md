# ADR 0030: Use Uniform, Colour-Coded Seed Logging

## Status

Accepted

## Decision

The API database seed uses one `[seed] <stage>: <message>` terminal format through its shared `SeedLogger`. Successful creation and completion messages are green, starts and idempotent skips are orange, and sanitized failures are red. The logger preserves the seed runner's safe error metadata while never printing credentials, secrets, SQL, raw database errors, or demo passwords.

## Verification

Run the API local-development seed and verify consistent coloured stage output, including orange skips on an idempotent rerun.
