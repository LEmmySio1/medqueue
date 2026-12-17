import { createRequire } from 'node:module';
import { assert, test } from 'vitest';

// Explicit opt-in: runs against a development database and rolls back every mutation.
test(
    'root reporting, sensitive disclosure, and cancellation database contracts',
    { skip: process.env.MEDQUEUE_DB_TESTS !== '1' },
    async () => {
        const require = createRequire(new URL('../../package.json', import.meta.url));
        require('dotenv').config({
            path: new URL('../../.env', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
            quiet: true,
        });
        assert.notEqual(process.env.NODE_ENV, 'production');
        const { default: Controller } = await import('../../src/app/controllers/RootPortalController.ts');
        const { dbConnection: db } = await import('../../src/database/database.ts');
        const { sql } = require('drizzle-orm');
        const originalExecute = db.execute.bind(db);
        const rollback = new Error('Test rollback');
        let output;
        const response = {
            status(code) {
                this.code = code;
                return this;
            },
            json(body) {
                output = body;
                return this;
            },
        };
        const invoke = async (method, params = {}, query = {}, body = {}) => {
            await Controller[method]({ params, query, body }, response);
            return { status: response.code, data: output.data };
        };
        try {
            await db.transaction(async (tx) => {
                db.execute = tx.execute.bind(tx);
                const filters = await invoke('appointmentFilters');
                assert.equal(filters.status, 200);
                assert.ok(Array.isArray(filters.data.facilities));
                assert.equal((await invoke('appointments', {}, { status: 'invalid' })).status, 400);
                assert.equal((await invoke('appointments', {}, { facilityId: 'invalid' })).status, 400);
                const { requireRoles } = await import('../../src/app/middleware/Authenticate.ts');
                const { createAccessToken } = await import('../../src/app/services/JwtService.ts');
                const accounts = await tx.execute(
                    sql`select distinct on (r.code) u.id, r.code, u.session_version from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where u.is_active = true and u.deleted_at is null order by r.code, u.id`,
                );
                for (const account of accounts.rows) {
                    const token = createAccessToken(account.id, account.code, {
                        session_version: account.session_version,
                        first_name: 'Test',
                        last_name: 'Account',
                        email: 'test@example.test',
                    });
                    let allowed = false;
                    await requireRoles('root')({ headers: { authorization: `Bearer ${token}` } }, response, () => {
                        allowed = true;
                    });
                    assert.equal(allowed, account.code === 'root');
                }
                const list = await invoke('appointments');
                assert.equal(list.status, 200);
                const organizations = await invoke('organizations');
                assert.equal(organizations.status, 200);
                assert.ok(
                    organizations.data.rows.every((organization) => Number.isInteger(organization.facilityCount)),
                );
                const organizationDirectory = await invoke('directory', { kind: 'organizations' });
                assert.equal(organizationDirectory.status, 200);
                assert.ok(
                    organizationDirectory.data.rows.every((organization) =>
                        Number.isInteger(organization.facilityCount),
                    ),
                );
                assert.equal((await invoke('createOrganization')).status, 400);
                const sample = await tx.execute(
                    sql`select id, patient_user_id, facility_id, appointed_doctor_id from appointments where deleted_at is null limit 1 for update`,
                );
                assert.ok(sample.rows[0], 'Development fixtures must include an appointment');
                const appointment = sample.rows[0];
                const id = String(appointment.id);
                const filtered = await invoke(
                    'appointments',
                    {},
                    { facilityId: String(appointment.facility_id), doctorId: String(appointment.appointed_doctor_id) },
                );
                assert.equal(filtered.status, 200);
                assert.ok(filtered.data.rows.length);
                assert.ok(filtered.data.total <= list.data.total);
                const details = await invoke('appointmentDetails', { id });
                assert.equal(details.status, 200);
                assert.equal(details.data.email, undefined);
                assert.equal((await invoke('appointmentSensitive', { id })).status, 200);
                const patient = await invoke('patientDetails', { id: String(appointment.patient_user_id) });
                assert.equal(patient.status, 200);
                assert.ok(patient.data.counts);
                assert.equal(patient.data.email, undefined);
                assert.ok(patient.data.recentAppointments.length <= 1);
                assert.equal(
                    (await invoke('patientSensitive', { id: String(appointment.patient_user_id) })).status,
                    200,
                );
                assert.equal((await invoke('appointmentDetails', { id: '0' })).status, 404);
                await tx.execute(sql`update appointments set status = 'confirmed' where id = ${appointment.id}`);
                assert.equal((await invoke('cancelAppointment', { id }, {}, { reason: '   ' })).status, 409);
                assert.equal((await invoke('cancelAppointment', { id }, {}, { reason: 'x'.repeat(501) })).status, 400);
                assert.equal(
                    (await invoke('cancelAppointment', { id }, {}, { reason: '  Test reason  ' })).status,
                    200,
                );
                const saved = await tx.execute(
                    sql`select status, cancel_reason, deleted_at from appointments where id = ${appointment.id}`,
                );
                assert.equal(saved.rows[0].status, 'cancelled');
                assert.match(saved.rows[0].cancel_reason, /^mqenc:1:/);
                const { clinicalCipher } = await import('../../src/app/services/ClinicalEncryption.ts');
                assert.equal(
                    clinicalCipher().decrypt(saved.rows[0].cancel_reason, 'appointments.cancel_reason'),
                    'Test reason',
                );
                assert.equal(saved.rows[0].deleted_at, null);
                assert.equal((await invoke('cancelAppointment', { id }, {}, { reason: 'Again' })).status, 409);
                await tx.execute(sql`update appointments set status = 'pending' where id = ${appointment.id}`);
                assert.equal((await invoke('cancelAppointment', { id })).status, 200);
                await tx.execute(sql`update appointments set status = 'completed' where id = ${appointment.id}`);
                assert.equal((await invoke('cancelAppointment', { id }, {}, { reason: 'No' })).status, 409);
                throw rollback;
            });
        } catch (error) {
            if (error !== rollback) throw error;
        } finally {
            db.execute = originalExecute;
            await db.$client.end();
        }
    },
);
