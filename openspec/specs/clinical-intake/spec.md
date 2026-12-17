# Clinical intake and vital signs

## Purpose

Record validated intake data with recorder attribution and protected allergy narratives.

## Evidence

- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)
- [apps/api/src/app/models/AppointmentPatientVitalModel.ts](../../../apps/api/src/app/models/AppointmentPatientVitalModel.ts)
- [apps/api/src/database/migrations/schema.ts](../../../apps/api/src/database/migrations/schema.ts)

### Architecture decisions

- [0092-nursing-clinical-intake-navigation.md](../../../docs/adr/0092-nursing-clinical-intake-navigation.md)
- [0094-appointment-follow-up-filter-and-clinical-intake-label.md](../../../docs/adr/0094-appointment-follow-up-filter-and-clinical-intake-label.md)
- [0129-appointment-vital-recorder-attribution.md](../../../docs/adr/0129-appointment-vital-recorder-attribution.md)
- [0133-canonical-clinician-routes-and-seed-attribution.md](../../../docs/adr/0133-canonical-clinician-routes-and-seed-attribution.md)

## Requirements

### Requirement: Intake authorization

Intake writes SHALL require an allowed nurse/staff role and an authorized facility appointment meeting date/status rules.

#### Scenario: Patient mutation

- **WHEN** a patient calls the clinical-intake mutation
- **THEN** the role guard refuses it

### Requirement: Vital validation

Intake SHALL validate finite numeric values and trim/validate supported optional clinical text.

#### Scenario: Invalid number

- **WHEN** a vital value is non-finite
- **THEN** the mutation is rejected

### Requirement: Recorder preservation

Intake SHALL upsert one vital record per appointment, preserve the original recorder on corrections, and disclose attribution only in authorized details.

#### Scenario: Correction

- **WHEN** a permitted user corrects an existing record
- **THEN** the original recorder is retained

### Requirement: Allergy protection

Allergy narratives SHALL use the protected appointment_patient_vitals.alergies context; numeric vitals SHALL remain outside this field-encryption scope.

#### Scenario: Allergy write

- **WHEN** an ORM intake write includes allergies
- **THEN** the narrative is persisted as ciphertext

### Requirement: Intake navigation and preserved recorder

Clinical Intake SHALL be restricted to authorized nurse/staff daily workflows, distinguish Record vitals from Update Vitals using explicit record presence, and require warning confirmation before correction. Server identity SHALL set the initial recorder; later edits SHALL preserve it. Existing unattributed rows SHALL remain null rather than receive invented attribution.

#### Scenario: Intake navigation and preserved recorder

- **WHEN** a second authorized staff member corrects an existing vital record
- **THEN** the original recorder is retained and legacy unknown attribution remains explicitly unknown
