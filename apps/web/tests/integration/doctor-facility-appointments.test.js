import { readFileSync } from 'node:fs';
import { assert, expect, test } from 'vitest';

const controller = readFileSync(
    new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
    'utf8',
);
const routes = readFileSync(new URL('../../../api/src/routes/ResourceRoutes.ts', import.meta.url), 'utf8');
const dailyPage = readFileSync(
    new URL('../../src/pages/admin/FacilityTodaysAppointments.tsx', import.meta.url),
    'utf8',
);
const adminLayout = readFileSync(new URL('../../src/shared/layouts/AdminDashboardLayout.tsx', import.meta.url), 'utf8');
const webRoutes = readFileSync(new URL('../../src/routes/routes.tsx', import.meta.url), 'utf8');
const adminAnnouncements = readFileSync(new URL('../../src/pages/admin/Announcements.tsx', import.meta.url), 'utf8');

test('doctor daily queue shows only visits handled by the doctor', () => {
    const route =
        "Router.add('GET', '/doctor/appointments/today', requireRoles('doctor'), PortalController.doctorAppointmentsToday);";
    const method = controller.slice(
        controller.indexOf('static async doctorAppointmentsToday'),
        controller.indexOf('static async cancelDoctorAppointment'),
    );

    assert.ok(routes.includes(route));
    assert.match(method, /a\.facility_id = \$\{facilityId\}/);
    assert.ok(method.includes('coalesce(ad.user_id, d.user_id) = ${user.userId}'));
    assert.ok(routes.includes("'/admin/appointments/daily-queue'"));
    assert.match(method, /as "isOwnedByCurrentDoctor"/);
    assert.match(method, /as "isAttendedByCurrentDoctor"/);
    assert.match(controller, /attended_doctor_id = \$\{currentDoctor\.id\}/);
    assert.match(dailyPage, /appointment\.isOwnedByCurrentDoctor/);
    assert.ok(dailyPage.includes("'My Appointments'"));
    expect(dailyPage).not.toContain('Cover a Colleague');
    expect(dailyPage).not.toContain('Start coverage');
    assert.match(method, /when 'ongoing' then 0 when 'confirmed' then 1 when 'pending' then 2/);
});

test('doctor navigation keeps the daily consultation queue beside the dashboard', () => {
    const dashboard =
        "{ label: 'Dashboard', href: '/', icon: 'dashboard', roles: ['root', 'admin', 'doctor', 'nurse', 'staff'] },";
    const todayAppointments =
        "{ label: 'Today’s Appointments', href: '/todays-appointments', icon: 'today', roles: ['doctor', 'admin'] },";

    assert.ok(adminLayout.includes(todayAppointments));
    assert.ok(adminLayout.indexOf(dashboard) < adminLayout.indexOf(todayAppointments));
});

test('root accounts keep announcement navigation inside the administrator portal', () => {
    expect(adminLayout).toMatch(
        /label: 'Announcements',[\s\S]*href: '\/announcements',[\s\S]*roles: \['root', 'admin', 'doctor', 'nurse', 'staff'\]/,
    );
    expect(adminLayout).not.toContain("href: '/root/announcements'");
    expect(webRoutes).toMatch(
        /path="\/announcements"[\s\S]*RoleProtected roles=\{\['root', 'admin', 'doctor', 'nurse', 'staff'\]\}/,
    );
    expect(adminAnnouncements).toContain("scope={isRoot ? 'root' : 'admin'}");
    expect(adminAnnouncements).toContain('activeFacilityOnly={isRoot}');
});
