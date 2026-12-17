# ADR 0096: Render one View action per root appointment row

**Status:** Accepted

## Context

`RootDirectoryTable` supplies the shared neutral View action for every root directory row. Root Appointments also supplied an identical View action through its page-specific action renderer, resulting in two controls that opened the same record.

## Decision

Root Appointments relies on the shared table View action and supplies only its conditional pending-appointment Edit action through `renderActions`.

## Consequences

Each root appointment row has one unambiguous View control. Pending rows retain their root-authorized Edit control, and the shared root-directory action contract stays consistent across pages.
