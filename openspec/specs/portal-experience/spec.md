# Portal navigation and presentation

## Purpose

Maintain distinct responsive portal shells and shared accessible controls.

## Evidence

- [apps/web/src/routes/routes.tsx](../../../apps/web/src/routes/routes.tsx)
- [apps/web/src/routes/guards.tsx](../../../apps/web/src/routes/guards.tsx)
- [apps/web/src/shared/layouts](../../../apps/web/src/shared/layouts)
- [apps/web/src/app.css](../../../apps/web/src/app.css)
- [apps/web/AGENTS.md](../../../apps/web/AGENTS.md)

## Requirements

### Requirement: Distinct lazy portals

Route composition SHALL keep public, patient, facility, and root portals distinct and use lazy boundaries with accessible loading states.

#### Scenario: Lazy route

- **WHEN** a permitted route loads
- **THEN** an accessible pending state precedes its content

### Requirement: Role-aware entry

Portal entry SHALL resolve role and active-assignment state; root SHALL NOT depend on active-facility UI context.

#### Scenario: Root entry

- **WHEN** root opens My Portal
- **THEN** navigation selects the root workspace

### Requirement: Shared interaction controls

Portal forms/dialogs SHALL follow shared searchable dropdown, focus, inline validation, and pending mutation conventions.

#### Scenario: Pending save

- **WHEN** a form mutation is running
- **THEN** the control communicates pending state

### Requirement: Clinical dates

Clinical date/time display SHALL follow Philippine dates and 12-hour times independently of configurable worker calendar settings.

#### Scenario: Time display

- **WHEN** a portal displays an appointment time
- **THEN** the shared display convention is used

### Requirement: Shell and account menu

Administrator/root shells SHALL own page width/scroll containers and expose personal account actions in the shared avatar menu.

#### Scenario: Account actions

- **WHEN** an administrator opens personal settings
- **THEN** the avatar menu supplies the actions
