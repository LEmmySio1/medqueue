# ADR 0013: Seamless medical-record views

## Status

Accepted

## Context

Protected patient demographics and root appointment records displayed each fact in a separate bordered, elevated card. This made clinical records read like dashboards and added visual containment inside an already framed portal page.

## Decision

Medical-record views retain authorization disclosures, page headers, and semantic section boundaries. Revealed demographics, appointment details, clinical intake, outcomes, and workflow notes use responsive labeled record rows with restrained dividers instead of individual cards. The shared record-detail grid applies this treatment across patient, administrator, and root detail views and modals, including the root user detail modal.

## Consequences

The record is easier to scan as a coherent clinical document while sensitive information remains protected until explicitly disclosed. The layout remains responsive: related fields split into two columns when space permits, while long values retain the full available row width.
