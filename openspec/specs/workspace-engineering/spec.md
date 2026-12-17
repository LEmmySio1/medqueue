# Workspace engineering and contributor workflow

## Purpose

Record the reviewed ADR-derived contracts for workspace engineering and contributor workflow. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0004-required-change-documentation.md](../../../docs/adr/0004-required-change-documentation.md)
- [0023-dashboard-source-organization-and-tests.md](../../../docs/adr/0023-dashboard-source-organization-and-tests.md)
- [0024-retire-legacy-web-workspace.md](../../../docs/adr/0024-retire-legacy-web-workspace.md)
- [0025-rename-dashboard-workspace-to-web.md](../../../docs/adr/0025-rename-dashboard-workspace-to-web.md)
- [0031-consolidated-contributor-guidance.md](../../../docs/adr/0031-consolidated-contributor-guidance.md)
- [0035-api-change-autonomy-and-project-wide-formatting.md](../../../docs/adr/0035-api-change-autonomy-and-project-wide-formatting.md)
- [0036-web-component-scss-modules.md](../../../docs/adr/0036-web-component-scss-modules.md)
- [0044-api-esm-emit-build.md](../../../docs/adr/0044-api-esm-emit-build.md)
- [0067-pnpm-only-workspace-scripts.md](../../../docs/adr/0067-pnpm-only-workspace-scripts.md)
- [0138-adr-derived-openspec-and-completion-archives.md](../../../docs/adr/0138-adr-derived-openspec-and-completion-archives.md)

## Requirements

### Requirement: Focused change documentation

Changes SHALL update the relevant README and ADR when behavior, architecture, operations, authorization, or deployment changes; contributor rules SHALL stay concise and durable. Required API work SHALL accompany the requested feature without an extra implementation approval step. Current repository instructions govern validation and documentation scope.

#### Scenario: Focused change documentation

- **WHEN** a change affects an API or deployment contract
- **THEN** its delivery includes the required API work, focused validation, and relevant documentation without copying obsolete contribution rules

### Requirement: Single web workspace and ESM runtime

The maintained browser workspace SHALL be apps/web with package @medqueue/web. The API SHALL emit Node-compatible ESM relative specifiers from explicit TypeScript source imports. Retired workspace paths and obsolete global-style entry points SHALL NOT be reintroduced from historical decisions.

#### Scenario: Single web workspace and ESM runtime

- **WHEN** a contributor updates workspace setup or API emit configuration
- **THEN** documentation targets the current web workspace and Node ESM contract

### Requirement: Package and formatting boundaries

Workspace scripts SHALL use pnpm with the supported pinned engine, while deployment-only npm commands remain valid inside generated standalone bundles. Maintained-source formatting SHALL exclude dependencies, imported skill material, generated migration output, and dist artifacts.

#### Scenario: Package and formatting boundaries

- **WHEN** a contributor runs source formatting or updates a workspace command
- **THEN** the maintained files and pnpm workspace boundary remain explicit

### Requirement: Tailwind and shared global styling

Web pages/components SHALL use Tailwind and matching shared primitives rather than new CSS/SCSS modules or the retired src/styles layer. The shared app.css/global-theme boundary SHALL own tokens and cross-component states. Historical styling experiments SHALL NOT be restored merely because their ADR filenames mention them.

#### Scenario: Tailwind and shared global styling

- **WHEN** a contributor adds presentation to a portal component
- **THEN** the implementation uses the current shared styling boundary without resurrecting obsolete modules

### Requirement: Decision provenance and completion archives

OpenSpec SHALL retain full-filename ADR provenance and explicit supersession/discrepancy notes. A completed change SHALL be archived only after its retained tasks and validation pass; pending production work SHALL be transferred to an active change rather than checked off as complete. ADR acceptance alone SHALL NOT be used as implementation/deployment evidence.

#### Scenario: Decision provenance and completion archives

- **WHEN** completed development work still contains unexecuted production tasks
- **THEN** the pending work remains active with its original completion boundary while the verified development item can be archived
