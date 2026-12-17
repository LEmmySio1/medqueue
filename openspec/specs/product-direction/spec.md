# Product direction and truthful capability claims

## Purpose

Record the reviewed ADR-derived contracts for product direction and truthful capability claims. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0032-connected-care-product-objectives.md](../../../docs/adr/0032-connected-care-product-objectives.md)

## Requirements

### Requirement: Implemented capability claims

Public messaging SHALL distinguish implemented care discovery and appointment workflows from referral management and broader capacity-coordination objectives. A product objective SHALL NOT be presented as a delivered authorized workflow without corresponding application and API support.

#### Scenario: Implemented capability claims

- **WHEN** copy describes future referral management
- **THEN** it is labeled as product direction rather than an available clinical feature
