# ADR 0035: Include Required API Work And Source-Only Formatting Checks In Every Change

**Status:** Accepted

## Context

Feature work can require an API contract or endpoint in addition to the web implementation. Formatting only edited files can leave maintained source inconsistent, while checking the entire repository also includes imported references and generated output that contributors must not rewrite.

## Decision

When a requested change requires API behavior or a new endpoint, implement it in the same delivery without a separate confirmation step. Format changed source files, then run `pnpm format:check` before focused validation. The check covers maintained application and utility source, tests, and source entry/configuration files. It excludes `.agent/` imports, documentation, generated migrations, dependency directories, and build/production output such as `dist/`. Production application source remains in scope; only generated production artifacts are excluded.

## Consequences

Changes can update the web and API contracts together while preserving existing authorization rules. The source-only check does not rewrite unrelated files; existing formatting failures should be reported separately from changed-file formatting and behavioral validation.
