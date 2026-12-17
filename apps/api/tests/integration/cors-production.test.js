import express from 'express';
import { once } from 'node:events';
import { assert, test } from 'vitest';
import { apiCors } from '../../src/app/services/ApiCors.ts';
test('applies the credentialed allowlist to API preflights', async () => {
    const app = express();
    app.use('/api', apiCors('https://portal.example.test'));
    const server = app.listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        for (const [origin, expected] of [
            ['https://portal.example.test', 'https://portal.example.test'],
            ['https://other.example.test', null],
        ]) {
            const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/health', {
                method: 'OPTIONS',
                headers: { origin, 'Access-Control-Request-Method': 'GET' },
            });
            assert.equal(response.headers.get('access-control-allow-origin'), expected);
            if (expected) assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
        }
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});
