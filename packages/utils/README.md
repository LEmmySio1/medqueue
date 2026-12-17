# MedQueue Flow Utilities

`@medqueue/utils` is the shared TypeScript utility package for MedQueue Flow workspaces. Its public API is exported from `index.ts`.

## Purpose, portal roles, and scope

This package does not implement portal routes or authorize users. It provides browser- and server-safe contracts used by the public, patient, facility-scoped operational, and root portal layers. Consumers must preserve their own API-enforced role and facility boundaries; no utility export may broaden access to patient or facility data.

## Architecture

Source exports are centralized in `index.ts` and bundled with esbuild for workspace consumers. Helpers are grouped by responsibility and must remain environment-appropriate: browser-safe contracts can be shared with the web app, while password helpers are server-only.

## Setup and environment alignment

Install dependencies once from the repository root with `pnpm install`. The package has no runtime environment variables; it relies on the consuming API or web workspace for runtime configuration. Keep its Node-only dependencies out of browser imports so Vite can bundle the web portal safely.

## Common commands

| Command                               | Purpose                                    |
| ------------------------------------- | ------------------------------------------ |
| `pnpm --filter @medqueue/utils build` | Bundle the public entrypoint with esbuild. |
| `pnpm format:check`                   | Check maintained source formatting.        |

## Contributor principles

- Add only broadly reusable helpers and public types with clear environment boundaries.
- Preserve public exports unless a documented contract change and migration plan are intentional.
- Update this README and a relevant ADR for public contract or supported-runtime changes; format and rebuild the package afterward.

## Security and privacy

Never add credentials, production data, JWT values, or logging of sensitive values to a shared helper. Do not import Node-dependent password helpers into browser code, and do not add helpers that bypass API authorization, privacy minimization, or facility scoping.

## Documentation

- [Contributor guidance](AGENTS.md) defines public-export and runtime-boundary rules.
- [ADR 0001](docs/adr/0001-shared-contracts.md) records the shared-contract decision.
- [ADR 0002](docs/adr/0002-utilities-documentation-baseline.md) records this package documentation baseline.

## Contents

- `HttpResponse` type and `MakeHttpResponse` response helper
- Generic helpers for arrays, buffers, events, names, numbers, objects, people, strings, URLs, and UUIDs
- Password helpers intended for server-side usage

## Use in a workspace

```ts
import { MakeHttpResponse, StringHelper, type HttpResponse } from '@medqueue/utils';
```

Do not import Node-dependent helpers, such as password or crypto utilities, into the browser bundle.

## Build

Run from the repository root:

```powershell
pnpm --filter @medqueue/utils build
```

The package bundles `index.ts` with esbuild. Do not edit the generated `index.js`; change the source exports or helpers instead.

## Appointment slot calculation

The browser-safe src/helpers/appointmentSlots.ts exports calculateAppointmentSlots(start,end,mode,value) and appointmentBookingWindow(now). The calculator validates HH:mm same-day clocks, derives whole-minute patient appointment starts and leftover minutes, and returns undefined when no appointment fits. Capacity mode preserves the requested patient count; duration mode fits complete appointments only. The booking window follows the Philippine calendar through the next 366 days. Browser code imports this helper directly to avoid Node-only exports from the package entry; API consumers may use the normal package export.
