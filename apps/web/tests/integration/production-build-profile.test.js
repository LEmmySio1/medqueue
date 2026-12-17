import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const dockerfile = readFileSync(new URL('../../Dockerfile', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

test('the ordinary web build selects the public production profile', () => {
    expect(packageJson.scripts.build).toContain('vite build --mode prod');
});

test('the production image builds against the public API profile', () => {
    expect(dockerfile).toContain('ARG VITE_API_URL=https://api-medqueue.napps.fyi/api');
    expect(dockerfile).toContain('RUN pnpm --filter @medqueue/web build:prod');
    expect(dockerfile).not.toContain('ARG VITE_API_URL=http://localhost:3000/api');
});
