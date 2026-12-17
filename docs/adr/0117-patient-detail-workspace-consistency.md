# ADR 0117: Align patient detail routes with the patient workspace

## Context

The patient appointment and outcome registers use a restrained, bordered clinical workspace. Their detail routes used a separate dark gradient hero and decorative treatment, making a patient appear to leave the portal's established visual system after opening a record.

## Decision

`/patient/appointments/:referenceCode` and `/patient/outcomes/:referenceCode` use the same white, bordered workspace treatment as their registers. They retain a clear patient-record heading, reference, summary metrics, shared status chips, clinical outcome hierarchy, and accessible return actions.

## Consequences

The route data, authorization checks, clinical content, and navigation destinations are unchanged. Removing the separate hero treatment makes record review visually continuous with the surrounding patient portal while preserving prominent clinical status and outcome information.
