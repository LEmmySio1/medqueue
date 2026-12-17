# MedQueue Flow OpenSpec

This directory records the project's behavioral baseline and change workflow. It uses the OpenSpec `spec-driven` schema. The initial baseline was reviewed from repository evidence on 2026-10-28; it does not assert that production has deployed the latest code or completed clinical-data encryption.

## Read the project

- [Capability index](capability-index.md): 27 capability areas with requirements and scenarios.
- [ADR traceability](reference/adr-traceability.md): every source ADR, its requirement targets, and historical refinements; [source fingerprints](reference/adr-traceability.json) support coverage checks.
- [Archive ledger](reference/archive-ledger.md): completion evidence and retained pending work.
- [Architecture and evidence](reference/architecture.md): roles, boundaries, data, implementation map, and known limitations.
- [API route inventory](reference/api-routes.md): explicit registrations and expanded resource-loop paths.
- [Clinical encryption guide](../docs/crypto-documentation.md): cryptographic design and complete deployment/backfill/recovery procedures.
- [Pending production rollout](changes/rollout-production-clinical-encryption/proposal.md): operator backup, maintenance, conversion, verification, and restart work.
- [Repository README](../README.md) and [ADRs](../docs/adr): setup/operations and decision history.

## Structure and authority

```text
openspec/
  config.yaml
  specs/<capability>/spec.md
  reference/architecture.md
  reference/api-routes.md
  changes/<change-name>/
    .openspec.yaml
    proposal.md
    design.md
    tasks.md
    specs/<capability>/spec.md
```

Main specs combine source-reviewed implemented contracts and explicitly linked ADR-derived intended contracts, using SHALL requirements and WHEN/THEN scenarios. The traceability register distinguishes superseded clauses, refinements, and discrepancies; an ADR link is not runtime conformance proof. A change folder holds its proposal, technical design, implementation tasks, and delta specs using ADDED/MODIFIED/REMOVED sections. Config supplies project constraints for future artifacts. References provide orientation rather than replacing API authorization code or executable tests.

The baseline includes production backfill safeguards whose implementation was verified separately from deployment. Pending production tasks have their own active rollout change. Completed development/documentation items can be archived after task and validation review; accepted ADRs are not automatically turned into completed implementation archives. Source ADRs stay under `docs/adr`. Main specs already contain the directly consolidated ADR requirements, so a documentation-only consolidation uses explicit skip-sync archival rather than duplicate requirement application.

## Commands

Use the pinned CLI without changing the workspace dependency graph:

```powershell
pnpm dlx @fission-ai/openspec@1.15.0 list --specs
pnpm dlx @fission-ai/openspec@1.15.0 list
pnpm dlx @fission-ai/openspec@1.15.0 validate --all --strict --no-interactive
pnpm dlx @fission-ai/openspec@1.15.0 status --change rollout-production-clinical-encryption
pnpm dlx @fission-ai/openspec@1.15.0 validate --archived --strict --no-interactive
```

The initial structure was created with `init --tools none`. No global assistant skills, editor integration, package dependency, or lockfile changes are required to read or validate these documents. To begin later work, use `new change <descriptive-name>`, inspect the schema templates/instructions, and write only the capabilities affected by that change. Retain all privacy and deployment constraints from repository instructions.

## Maintenance workflow

1. Read the relevant main specs, source links, README, and ADRs.
2. Write the proposal's problem, capability impact, scope, and non-goals.
3. Write design choices, access/privacy consequences, migration/recovery, and validation.
4. Add delta requirements with concrete success and rejection scenarios; do not copy unrelated capabilities into every change.
5. Implement and run focused validation. Keep production actions distinct from development tests.
6. Update affected main specs and evidence links when behavior changes; ensure delta synchronization is not applied twice.
7. Complete/archive only the work actually delivered. Preserve pending operator rollout tasks or split them into a separately tracked change before archival.

Documentation validation checks formatting/schema structure; it is not runtime validation, a penetration test, or evidence that a backup can be restored. Do not put actual key values, patient content, environment secrets, or database URLs into any spec or scenario.

## Format references

- [Official OpenSpec getting started](https://github.com/Fission-AI/OpenSpec/blob/main/docs/getting-started.md)
- [Official CLI reference](https://github.com/Fission-AI/OpenSpec/blob/main/docs/cli.md)
- [Official project configuration](https://github.com/Fission-AI/OpenSpec/blob/main/docs/customization.md)

The local commands above are pinned to 1.15.0. Upstream main-branch documentation can describe later changes; verify a version upgrade before changing workflows.
