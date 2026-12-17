# Shared Utilities Guidance

`@medqueue/utils` contains helpers and contracts shared by the API and web applications.

- Add only broadly reusable, environment-appropriate helpers and types.
- Keep browser bundles free of Node-only dependencies such as password-hashing modules.
- Preserve public exports and rebuild the package after changing them.
- Update the package README and an ADR for public contract changes.

See the root `AGENTS.md` for repository-wide conventions.

## Documentation set

Keep this file, `README.md`, and `docs/adr/` aligned when a public export, supported runtime, or package build contract changes. The README documents consumer usage; ADRs record decisions about cross-workspace contracts.
