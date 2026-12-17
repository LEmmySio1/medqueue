import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { applicationDeploymentStatus } from '../../src/app/services/ApplicationDeploymentStatus.ts';

const git = vi.hoisted(() => ({ manifests: new Map<string, string>() }));
vi.mock('node:child_process', () => ({
    execFile: vi.fn((_command, [_directoryFlag, _directory, _show, path], _options, callback) => {
        const manifest = git.manifests.get(path);
        if (manifest === undefined) callback(new Error('Commit not available'));
        else callback(null, { stdout: manifest });
    }),
}));

const current = 'a'.repeat(40);
const target = 'b'.repeat(40);
const checkedAt = '2026-11-15T14:59:00.000Z';
const now = Date.parse(checkedAt) + 15_000;
const report = { status: 'ok', checked_at: checkedAt, deployed_commit: current, remote_commit: target };
let directory: string;
let path: string;
let releasePath: string;
const readStatus = () => applicationDeploymentStatus({ path, releasePath, now });

beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'medqueue-deployment-status-'));
    path = join(directory, 'status.json');
    releasePath = join(directory, 'release.json');
});

afterEach(async () => {
    await rm(path, { force: true });
    await rm(releasePath, { force: true });
    await rmdir(directory);
    git.manifests.clear();
});

test.each([
    [{ deployment_status: 'deployed', remote_commit: current }, 'up-to-date', null],
    [{ deployment_status: 'running', checkout_commit: target }, 'deploying', target],
    [{ deployment_status: 'deployed' }, 'pending', target],
    [{ deployment_status: 'failed', failed_commit: target }, 'failed', target],
    [{ deployment_status: 'failed', failed_commit: 'c'.repeat(40) }, 'pending', target],
    [{ status: 'error', deployment_status: 'running', error: 'Private diagnostic' }, 'unavailable', null],
    [{ checked_at: '2026-11-15T14:00:00Z', deployment_status: 'running' }, 'unavailable', null],
    [{ remote_commit: '/private/status.json' }, 'unavailable', null],
])('classifies checker report %j as %s', async (fields, state, targetCommit) => {
    await writeFile(path, JSON.stringify({ ...report, ...fields }));
    expect(await readStatus()).toEqual({
        currentVersion: current.slice(0, 12),
        targetVersion: targetCommit?.slice(0, 12) ?? null,
        currentReleaseVersion: null,
        targetReleaseVersion: null,
        state,
    });
});

test('falls back safely when the deployment status file is missing or malformed', async () => {
    const unavailable = {
        currentVersion: null,
        targetVersion: null,
        currentReleaseVersion: null,
        targetReleaseVersion: null,
        state: 'unavailable',
    };
    expect(await readStatus()).toEqual(unavailable);
    await writeFile(path, '{');
    expect(await readStatus()).toEqual(unavailable);
});

test('reads the running version from the build and the target version from the exact candidate commit', async () => {
    await writeFile(releasePath, JSON.stringify({ version: '1.0.0', revision: current }));
    await writeFile(path, JSON.stringify({ ...report, deployment_status: 'running' }));
    git.manifests.set(`${target}:package.json`, JSON.stringify({ version: '1.1.0' }));

    expect(await readStatus()).toEqual({
        currentVersion: current.slice(0, 12),
        targetVersion: target.slice(0, 12),
        currentReleaseVersion: '1.0.0',
        targetReleaseVersion: '1.1.0',
        state: 'deploying',
    });
});

test('shows a versioned build without a checker and falls back to the commit for an invalid target version', async () => {
    await writeFile(releasePath, JSON.stringify({ version: '2.0.1', revision: null }));
    expect(await readStatus()).toMatchObject({ currentReleaseVersion: '2.0.1', state: 'unavailable' });

    await writeFile(path, JSON.stringify({ ...report, deployment_status: 'running' }));
    git.manifests.set(`${target}:package.json`, JSON.stringify({ version: '02.1.0' }));
    expect(await readStatus()).toMatchObject({
        currentReleaseVersion: '2.0.1',
        targetVersion: target.slice(0, 12),
        targetReleaseVersion: null,
    });
});
