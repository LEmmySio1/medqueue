# ADR 0131: Recover local Windows PDF rendering with Microsoft Edge

## Status

Accepted

## Context

The report endpoints render private PDFs in memory through Puppeteer. A local
Windows installation can have Puppeteer's cached Chrome executable present but
unable to start because of an invalid side-by-side configuration. The generic
503 response correctly avoids exposing a raw host error, but it prevents local
report downloads even when a compatible installed Microsoft Edge browser is
available.

## Decision

An operator-provided `PUPPETEER_EXECUTABLE_PATH` remains the sole executable
candidate when configured. Without that setting, the renderer first uses
Puppeteer's default browser. On Windows only, if that launch fails, it then
attempts an installed Microsoft Edge executable in the standard program-files
locations. Other operating systems retain Puppeteer's existing default-only
behavior.

## Consequences

The local dependency install invokes Puppeteer's browser CLI directly with the
current Node executable. This avoids launching the Windows pnpm command shim
from Node. Environments with a preinstalled browser can still set
`PUPPETEER_SKIP_DOWNLOAD=true`.

Local Windows development can recover from a broken Puppeteer cache without
changing an environment file or disclosing renderer details to the browser.
Production operators continue to configure and validate their intended Chrome
or Chromium executable explicitly. If no candidate starts, the API preserves
the existing generic 503 response and no report content is stored.
