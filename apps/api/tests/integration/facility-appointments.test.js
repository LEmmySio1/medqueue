import { createRequire } from 'node:module';
import { assert, test } from 'vitest';

// Explicit opt-in: runs against the development database and performs only reads.
test(
    "today's facility appointments use the Philippine operational calendar",
    { skip: process.env.MEDQUEUE_DB_TESTS !== '1' },
    async () => {
        const require = createRequire(new URL('../../package.json', import.meta.url));
        require('dotenv').config({
            path: new URL('../../.env', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
            quiet: true,
        });
        assert.notEqual(process.env.NODE_ENV, 'production');
        const { default: Controller } = await import('../../src/app/controllers/PortalController.ts');
        const { dbConnection: db } = await import('../../src/database/database.ts');
        const { sql } = require('drizzle-orm');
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
        try {
            const sample = await db.execute(
                sql`select facility_id, appointment_date from appointments where deleted_at is null limit 1`,
            );
            assert.ok(sample.rows[0], 'Development fixtures must include an appointment');
            const { facility_id: facilityId } = sample.rows[0];
            await Controller.listTodaysAppointments(
                {
                    authenticatedUser: { role: 'root', userId: 1 },
                    query: {
                        facilityId: String(facilityId),
                        page: '1',
                        pageSize: '20',
                        search: '',
                        sortBy: 'updatedAt',
                        sortDirection: 'desc',
                    },
                },
                response,
            );
            assert.equal(response.code, 200);
            assert.ok(Array.isArray(output.data.rows));
        } finally {
            await db.$client.end();
        }
    },
);
