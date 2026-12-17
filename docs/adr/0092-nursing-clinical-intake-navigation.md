# ADR 0092: Nursing clinical-intake navigation

## Status

Accepted

## Context

The facility-scoped clinical-intake workflow already limits nurses and staff to today's confirmed appointments and permits them to create or update the associated vital signs. Its route was not represented in the operations sidebar, leaving those authorized users without an in-portal path to the workflow.

## Decision

Add a **Clinical Intake** sidebar item for nurse and staff roles. It links to the existing `/admin/nursing/todays-appointments` route and does not change the route guard or API authorization: both remain restricted to nurse and staff roles with an active authorized facility.

## Consequences

Nurses can reach the current appointment vital-signs queue from normal portal navigation. Facility scope, the Philippine current-day boundary, and the existing API-side authorization checks remain the authority for the records shown and updated.
