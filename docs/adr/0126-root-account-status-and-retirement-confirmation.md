# 0126 Root account status and retirement confirmation

## Status

Accepted

## Context

Root administrators need to distinguish usable accounts from retired accounts without losing audit visibility. Retiring an account changes authorization state and ends its sessions, so it needs an explicit confirmation from the currently signed-in root administrator.

## Decision

Root Users, Staff, and Patients directories are split into Active and Inactive tabs. The clinician workspace has separate Doctors, Nurses, Inactive Doctors, and Inactive Nurses tabs. Each tab asks the root directory endpoint for its matching active state, and inactive views include retired accounts. Users, Staff, and clinician tables omit the redundant Is Active column because the selected tab already communicates account state; the Users role value is rendered with readable title casing. Changing the Users account-state tab closes any open record view or mutation dialog so an active account cannot be edited while the inactive workspace is displayed.

The retirement dialog requires the current root password. The API verifies that password before it changes the target account, in addition to retaining the existing root-only authorization and self-retirement protection. Passwords are never returned or recorded in notification data.

The shared searchable dropdown accepts an explicit `emptyOptionLabel` for optional fields. Callers provide a context-specific label such as `None` or `All Facilities`; required selectors do not receive an empty option.

System Status no longer exposes a root-account presence count.

## Consequences

Account retirement remains an auditable soft-retirement operation while root users can inspect inactive records. Retirement uses the explicit root-directory role mapping for every directory kind, including the singular `staff` role, so it cannot derive an invalid role code from a pluralized route segment. Consumers must opt in to the dropdown empty option and use a label that describes the applicable category.
