# ADR 0156: Decimal temperature readings

The shared vitals form previously used the default whole-number step, the API required an integer, and PostgreSQL stored temperature as `smallint`. A reading such as 36.7°C could not be saved.

Allow decimal temperature input in the existing shared form and use the existing finite-decimal API parser. Store temperature as double precision, preserving the API's number contract and existing whole-number values. Heart rate and oxygen saturation remain unchanged. No new form, endpoint, or sample records are introduced.

Apply migration `20261124090000_decimal_vitals_temperature` before saving decimal temperatures. Back up the database before rollout. Reapplying the conversion is safe; do not downgrade the column to an integer after decimals have been recorded. Existing role, facility, consultation-state, and recorder-preservation rules remain unchanged.

The controller regression exercises the migration, saving 36.7, correcting to 37.2, rejecting nonnumeric input, and preserving the original recorder and access restrictions.
