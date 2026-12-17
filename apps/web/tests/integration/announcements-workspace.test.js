import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const management = readFileSync(
    new URL('../../src/shared/components/AnnouncementManagement.tsx', import.meta.url),
    'utf8',
);
const controller = readFileSync(
    new URL('../../../api/src/app/controllers/AnnouncementController.ts', import.meta.url),
    'utf8',
);

test('announcement workspaces use accessible category tabs and a full social feed', () => {
    expect(management).toContain("import { TabbedPanel, TabbedUi } from './TabbedUi.tsx';");
    expect(management).toContain('label="Announcement categories"');
    expect(management).toContain('value="general" selectedValue={activeTab}');
    expect(management).toContain('value="alerts" selectedValue={activeTab}');
    expect(management).toContain('compact={false}');
    expect(management).toContain('A shared wall for news, advisories, and events in your current portal scope.');
    expect(management).toContain("target.closest<HTMLElement>('.portal-page')");
    expect(management).not.toContain('overflow-y-auto p-4');
    expect(management).not.toContain('lg:h-[calc(100dvh-18rem)]');
});

test('root users in the administrator portal have an active-facility read view', () => {
    expect(management).toContain('activeFacilityOnly = false');
    expect(management).toContain("scope === 'root' && !activeFacilityOnly");
    expect(management).toContain("(scope === 'root' && !activeFacilityOnly) || facilityId");
    expect(management).toContain("current.role === 'admin' || (scope === 'root' && !activeFacilityOnly)");
    expect(management).toContain("queryParameters.set('facilityId', facilityId)");
    expect(controller).toContain('announcementRows(facilityId, false, !facilityId)');
    expect(controller).toContain('announcementById(announcementId, facilityId, !facilityId)');
    expect(management).toContain('{!activeFacilityOnly && (');
});

test('only the dedicated root portal includes a page-level facility filter', () => {
    expect(management).toContain("scope === 'root' && !activeFacilityOnly");
    expect(management).toContain('Filter announcements by facility');
    expect(management).toContain('All facilities and network-wide');
});

test('administrator publishing requires a managed facility target', () => {
    const create = controller.slice(
        controller.indexOf('static async create'),
        controller.indexOf('static async update'),
    );

    expect(create).toContain("request.authenticatedUser!.role === 'admin'");
    expect(create).toContain('!facilityId || !(await accessesFacility(request, facilityId))');
    expect(create).toContain('Administrators can publish only for their active managed facility.');
});

test('scheduled announcements use a manager-only list and offer existing edit and delete actions', () => {
    expect(management).toContain("scheduledParameters.set('scheduled', 'true')");
    expect(management).toContain('value="scheduled" selectedValue={activeTab}');
    expect(management).toContain('actions={actions(item)}');
    expect(controller).toContain("scheduled && request.authenticatedUser!.role !== 'admin'");
    expect(controller).toContain('a.published_at > now()');
});
