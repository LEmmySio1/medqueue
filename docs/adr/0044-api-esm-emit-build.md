# ADR 0044: Emit The API As Node.js ESM

## Status

Accepted

## Context

The API is a Node.js ESM package and uses explicit relative TypeScript import extensions in source. TypeScript rejects JavaScript emission when `allowImportingTsExtensions` is enabled without an output-safe rewrite strategy, causing the standard API build to fail with TS5096.

## Decision

Compile the API with `module` and `moduleResolution` set to `nodenext`, retaining explicit source extensions and enabling `rewriteRelativeImportExtensions`. Emitted JavaScript therefore uses Node-compatible relative `.js` specifiers while source stays explicit and TypeScript-safe. Exclude generated Drizzle migrations from the runtime compilation boundary; migration tooling owns those files separately.

## Consequences

`pnpm --filter @medqueue/api build` is now the supported API build check. Generated `apps/api/dist` remains build output and must not be committed. No API contract, authorization behavior, database migration, or deployment data change is required; deployment continues to run the emitted ESM entry point. Migration generation and execution remain unchanged.

## Verification

Run the API build, then inspect the emitted relative imports if troubleshooting a deployment. Run `pnpm format:check` to keep maintained source and tests consistently formatted.
