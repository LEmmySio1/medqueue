# Legacy authentication column compatibility repair

## Decision

Provide a targeted, repeatable SQL repair for legacy users tables missing current authentication and appearance columns. Match the canonical schema defaults, preserve existing columns and records, and apply the additions in a transaction with a bounded lock wait. Keep the legacy misspelled token column intact; do not copy old session tokens into the current authentication fields.

## Scope

This repair restores login column compatibility. It does not reset the database, change API behavior, or rewrite migration history. Full migration baselining requires a separate schema comparison. Validate using a transaction rollback rehearsal and zero-row login projection before applying.
