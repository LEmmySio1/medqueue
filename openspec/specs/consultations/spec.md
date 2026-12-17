# Doctor consultations and outcomes

## Purpose

Control daily queues, consultation editing, completion, and scoped clinical history.

## Evidence

- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)
- [apps/api/src/app/services/AppointmentOutcome.ts](../../../apps/api/src/app/services/AppointmentOutcome.ts)
- [apps/api/src/database/migrations/schema.ts](../../../apps/api/src/database/migrations/schema.ts)

## Requirements

### Requirement: Daily queue

The doctor queue SHALL use the authenticated doctor active assigned facility and Philippine date, ordering ongoing, confirmed, and completed visits by workflow.

#### Scenario: Queue view

- **WHEN** an assigned doctor opens the daily queue
- **THEN** the result reflects the authorized facility day

### Requirement: One ongoing consultation

Queue-in SHALL recheck facility/date/state and the doctor ongoing-visit condition before advancing a confirmed appointment.

#### Scenario: Existing ongoing visit

- **WHEN** a doctor already has an ongoing visit at that facility today
- **THEN** a second queue-in is refused

### Requirement: Attending-doctor editing

Only the attending doctor on an authorized ongoing consultation SHALL create/update its single validated diagnosis/prescription outcome.

#### Scenario: Completed outcome

- **WHEN** a doctor attempts editing after completion
- **THEN** the mutation is refused

### Requirement: Completion and history

Completion SHALL require an outcome. Consultation history SHALL retain the authorized patient/facility query scope.

#### Scenario: Missing outcome

- **WHEN** a doctor requests completion without an outcome
- **THEN** completion is refused
