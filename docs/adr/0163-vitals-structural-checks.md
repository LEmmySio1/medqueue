# ADR 0163: Vitals structural checks only

Status: Accepted (2026-12-05); clinical limits NEEDS-DECISION

## Context

Vitals accepted impossible values (negative heart rate, values beyond the smallint column).

## Decision

`services/VitalsValidation.ts` rejects non-numeric, non-integer (heart rate and oxygen) and impossible values before any write (heart rate 1-300, oxygen 0-100, temperature 20-45, weight 0.1-700) and returns 400. Migration `20261205120000_integrity_checks_and_lookup_indexes` adds matching structural `CHECK` constraints (`NOT VALID`, so legacy rows never block it; heart rate zero or more, oxygen 0-100, temperature and weight positive). The database maps a check violation (23514) to 400. The web form uses the same bounds. These bounds are data-plausibility guards: they reject impossible or corrupt input and are not clinical alert thresholds. The user decision (2026-12-05) is to keep the checks that exist and add no clinical upper limits until a clinician provides them. Whether to loosen these bounds to purely structural column limits (heart rate 0-32767, temperature and weight above 0) is an open decision for the user; if chosen, the API, the web mirror and the tests change together.

## Migration and rollout

Run the migration, then deploy the API and web. Rollback: revert the code; the constraints can stay.
