# 0109: Administrator-Portal Root Announcements Route

## Status

Accepted

## Context

Root accounts can enter the administrator portal. Its sidebar previously treated Announcements as an external root-portal link, which navigated to `/root/announcements` instead of keeping the user in the current `/admin` portal. A standard administrator already used the local route, while a root account needs a read-only view of the facility currently selected in the administrator portal.

## Decision

Use the local `/announcements` sidebar route for every role in the administrator portal. The page and detail route select the root API scope for a root account, while their browser-list and detail paths stay local to the administrator router. In that local route, a root account follows the selected administrator-portal facility and lists that facility's and network-wide posts; the page exposes no page actions, create, edit, or delete controls. The independent root portal continues to use its existing `/root/announcements` route for network-wide and cross-facility management.

## Consequences

The root API remains database-wide, but the administrator-portal UI deliberately constrains root announcement access to a selected-facility read view. Administrators, doctors, nurses, and staff keep their existing facility-scoped page and API boundary. Navigation from an administrator portal session no longer changes portal URL or shell unexpectedly.

## Verification

Run the targeted web test and `pnpm --filter @medqueue/web build`. Manually verify Announcements list and detail navigation for root and administrator sessions opened below `/admin`.
