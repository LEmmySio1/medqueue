import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const apiRoutes = readFileSync(new URL('../../../api/src/routes/ResourceRoutes.ts', import.meta.url), 'utf8');
const apiController = readFileSync(
    new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
    'utf8',
);
const routes = readFileSync(new URL('../../src/routes/routes.tsx', import.meta.url), 'utf8');
const cards = readFileSync(new URL('../../src/shared/components/NetworkFacilityCards.tsx', import.meta.url), 'utf8');
const dropdown = readFileSync(new URL('../../src/shared/components/SearchableDropdown.tsx', import.meta.url), 'utf8');

test('patient facility profiles stay patient-only and include active doctors with specializations', () => {
    expect(apiRoutes).toContain(
        "'/patient/facilities/:id', requireRoles('patient'), PortalController.patientFacilityDetails",
    );
    expect(apiController).toContain('static async patientFacilityDetails');
    expect(apiController).toContain('join doctors d on d.id = df.doctor_id and d.is_active = true');
    expect(apiController).toContain('s.name as specialization');
    expect(routes).toContain('path="/patient/our-network/facility/:facilityId"');
});

test('network cards keep local facilities first for patients and make their names actionable', () => {
    expect(cards).toContain("query.set('prioritizeCity', patientCity.trim())");
    expect(cards).toContain('onViewFacility?: (facility: NetworkFacility) => void');
    expect(cards).toContain('onClick={() => onViewFacility(facility)}');
    expect(cards).toContain('IconCalendarPlus');
});

test('network specialization filters stay in a checkbox multi-select dropdown', () => {
    expect(cards).toContain('selectedValues={selectedSpecializations}');
    expect(cards).toContain('onToggle={(value)');
    expect(cards).not.toContain('specializationToAdd');
    expect(dropdown).toContain('type="checkbox"');
    expect(dropdown).toContain("selectedCount === 1 ? 'specialization' : 'specializations'");
});

test('network filter controls keep a fixed matching height', () => {
    expect(cards).toContain('triggerClassName="h-11 min-h-0 overflow-hidden"');
    expect(cards).toContain('h-11 min-h-0 w-full items-center justify-center');
    expect(cards).not.toContain('className="self-center text-left text-sm font-bold text-slate-700');
});

test('public network visitors can open the same privacy-safe facility profile', () => {
    expect(apiRoutes).toContain("'/public/network/facilities/:id', PortalController.publicFacilityDetails");
    expect(apiController).toContain('static async publicFacilityDetails');
    expect(routes).toContain('path="/our-network/facility/:facilityId"');
});
