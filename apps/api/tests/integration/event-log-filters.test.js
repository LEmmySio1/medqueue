import { createRequire } from 'node:module';
import { assert, test } from 'vitest';

// Explicit opt-in: runs a read-only Event Logs query against a development database.
test('event logs accept a blank optional end date', { skip: process.env.MEDQUEUE_DB_TESTS !== '1' }, async () => {
    const require = createRequire(new URL('../../package.json', import.meta.url));
    require('dotenv').config({
        path: new URL('../../.env', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
        quiet: true,
    });
    assert.notEqual(process.env.NODE_ENV, 'production');
    const { default: MonitoringController } = await import('../../src/app/controllers/MonitoringController.ts');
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

    await MonitoringController.eventLogs({ query: { limit: '50', from: '2026-09-11', to: '' } }, response);

    assert.equal(response.code, 200);
    assert.ok(Array.isArray(output.data.rows));
});
