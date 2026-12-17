# ADR 0014: Patient record section order

## Status

Accepted

## Context

The patient appointment and outcome detail routes displayed recorded clinical intake beside or apart from appointment details. The appointment page also showed an isolated “New appointment” callout, which could be confused with appointment status on cancelled records.

## Decision

Present patient records as a vertical clinical document. Keep the initial-versus-follow-up classification inside Appointment details as **Initial visit** or **Follow-up**, and place Clinical intake as the next labeled record block after appointment details. Outcomes remain their own block.

## Consequences

Patients can read visit context before the recorded vitals without scanning a second column. Appointment status remains represented by its status chip, while visit type is clearly distinct.
