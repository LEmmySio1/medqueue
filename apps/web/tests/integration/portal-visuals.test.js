import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const rootTools = readFileSync(new URL('../../src/pages/root/RootTools.tsx', import.meta.url), 'utf8');
const rootVisuals = readFileSync(new URL('../../src/pages/root/RootVisuals.tsx', import.meta.url), 'utf8');
const adminLayout = readFileSync(new URL('../../src/shared/layouts/AdminDashboardLayout.tsx', import.meta.url), 'utf8');
const rootLayout = readFileSync(new URL('../../src/shared/layouts/RootDashboardLayout.tsx', import.meta.url), 'utf8');
const accountSettings = readFileSync(
    new URL('../../src/shared/components/AccountSettings.tsx', import.meta.url),
    'utf8',
);
const announcements = readFileSync(
    new URL('../../src/shared/components/AnnouncementManagement.tsx', import.meta.url),
    'utf8',
);
const appCss = readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8');
const adminDashboardPanels = readFileSync(
    new URL('../../src/pages/admin/shared/DashboardPanels.tsx', import.meta.url),
    'utf8',
);
const adminSearch = readFileSync(new URL('../../src/pages/admin/Search.tsx', import.meta.url), 'utf8');
const rootDashboard = readFileSync(new URL('../../src/pages/root/RootDashboard.tsx', import.meta.url), 'utf8');
const rootSearch = readFileSync(new URL('../../src/pages/root/RootSearch.tsx', import.meta.url), 'utf8');
const announcementAlerts = readFileSync(
    new URL('../../src/shared/components/AnnouncementAlerts.tsx', import.meta.url),
    'utf8',
);
const pendingAppointmentAlert = readFileSync(
    new URL('../../src/shared/components/PendingAppointmentAlert.tsx', import.meta.url),
    'utf8',
);
const pageActions = readFileSync(new URL('../../src/shared/components/PageActions.tsx', import.meta.url), 'utf8');

test('root Visuals separates administrator and root headers while preserving page actions', () => {
    expect(rootTools).toContain("'Visuals'");
    expect(rootTools).toContain('Control page headers and theme switching across operational portals.');
    expect(rootVisuals).toContain('Show administrator page headers');
    expect(rootVisuals).toContain('Show root page headers');
    expect(rootVisuals).toContain('Make light and dark theme controls available in the top bar and Account Settings.');
    expect(rootVisuals).toContain("scope: 'Administrator portal'");
    expect(rootVisuals).toContain("scope: 'Root portal'");
    expect(rootVisuals).toContain("scope: 'Administrator and root portals'");
    expect(rootVisuals).toContain('className="peer sr-only"');
    expect(rootVisuals).toContain("enabled ? 'translate-x-5' : 'translate-x-0'");
    expect(rootVisuals).toContain('Persistent storage ready');
    expect(rootVisuals).toContain("method: 'PUT', body: draft");
    expect(rootVisuals).not.toContain('body: JSON.stringify(draft)');
    expect(adminLayout).toContain("usePortalVisuals('admin')");
    expect(rootLayout).toContain("usePortalVisuals('root')");
    expect(adminLayout).toContain('visuals.themeSwitchingEnabled && <ThemeSwitch />');
    expect(accountSettings).toContain('visuals.themeSwitchingEnabled');
    expect(rootVisuals).toContain('[key]: event.target.checked');
    expect(readFileSync(new URL('../../src/shared/components/usePortalVisuals.ts', import.meta.url), 'utf8')).toContain(
        '}, [currentToken, operational]);',
    );
    expect(appCss).toContain('.portal-page-header:not(.portal-page-header--persistent)');
    expect(appCss).toContain('.portal-page-actions--attached');
    expect(appCss).toContain('.portal-page-header:has(+ .portal-page-actions--attached)');
    expect(appCss).toContain(
        '.portal-page-header:has(+ .portal-page-actions--attached) + .portal-page-actions--attached',
    );
    expect(appCss).not.toContain('.portal-page-actions--attached {\n    @apply mt-0');
    expect(appCss).toContain("[data-portal-page-headers='hidden'] .portal-pending-appointment-alert");
    expect(appCss).toContain('margin-bottom: 0 !important;');
    expect(appCss).toContain('.portal-page:has(.portal-pending-appointment-alert)');
    expect(appCss).toContain('margin-top: 1.5rem !important;');
    expect(announcementAlerts).toContain('mb-6 w-full space-y-3');
    expect(pendingAppointmentAlert).toContain('portal-pending-appointment-alert mb-6');
    expect(adminDashboardPanels).toContain('portal-page-header portal-page-header--persistent');
    expect(adminSearch).toContain('portal-page-header portal-page-header--persistent');
    expect(rootDashboard).toContain('portal-page-header portal-page-header--persistent');
    expect(rootSearch).toContain('portal-page-header portal-page-header--persistent');
    expect(pageActions).toContain('portal-page-actions__search min-w-0 flex-1');
    expect(pageActions).toContain('min-w-0 max-w-full shrink-0 flex-wrap items-center gap-2 sm:ml-auto sm:justify-end');
});

test('announcement tabs sit opposite the root filter and create action', () => {
    expect(announcements).toContain('announcement-workspace-toolbar');
    expect(announcements).toContain('xl:flex-row xl:items-center xl:justify-between');
    expect(announcements).not.toContain('rounded-xl border border-slate-200 bg-white p-2 shadow-sm');
    expect(announcements).toContain('announcement-workspace-filter');
    expect(announcements).toContain('flex shrink-0 flex-wrap items-center justify-end gap-2');
    expect(announcements).not.toContain("import { PageActions } from './PageActions.tsx';");
    expect(announcements).toContain('Filter announcements by facility');
    expect(announcements).toContain('Create announcement');
});
