import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

const controller = readFileSync(
    new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
    'utf8',
);
const appointmentList = readFileSync(new URL('../../src/pages/admin/AppointmentList.tsx', import.meta.url), 'utf8');

test("Today's Appointments uses the Philippine date and shows each visit’s status", () => {
    const method = controller.slice(
        controller.indexOf('static async listTodaysAppointments'),
        controller.indexOf('static async pendingAppointmentAlert'),
    );

    assert.match(method, /a\.appointment_date = \(now\(\) at time zone 'Asia\/Manila'\)::date/);
    assert.match(method, /listFacilityAppointmentRegister\(request, response, true\)/);
    assert.match(appointmentList, /status === 'today' && <th>Status<\/th>/);
    assert.match(appointmentList, /statusClassNames\[row\.status\]/);
});
