import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';

const reportSchema = z.object({
    status: z.enum(['ok', 'error']),
    checked_at: z.string(),
    deployed_commit: z.string().optional(),
    remote_commit: z.string().optional(),
    failed_commit: z.string().optional(),
    deployment_status: z.enum(['running', 'deployed', 'failed']).optional(),
});
const releaseSchema = z.object({
    version: z.string().regex(/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/),
    revision: z.string().nullish(),
});
const runGit = promisify(execFile);
const releaseFile = fileURLToPath(
    new URL(import.meta.url.endsWith('.ts') ? '../../../../../package.json' : '../../release.json', import.meta.url),
);

type DeploymentStatus = {
    currentVersion: string | null;
    targetVersion: string | null;
    currentReleaseVersion: string | null;
    targetReleaseVersion: string | null;
    state: 'up-to-date' | 'deploying' | 'pending' | 'failed' | 'unavailable';
};

const commitId = (value?: string) => (value && /^(?:[a-f\d]{40}|[a-f\d]{64})$/.test(value) ? value : null);

async function readRelease(path: string) {
    try {
        return releaseSchema.parse(JSON.parse(await readFile(path, 'utf8')));
    } catch {
        return null;
    }
}

async function versionAtRevision(repo: string, revision: string): Promise<string | null> {
    try {
        const { stdout } = await runGit('git', ['-C', repo, 'show', `${revision}:package.json`], {
            timeout: 2_000,
            maxBuffer: 64 * 1024,
            windowsHide: true,
        });
        return releaseSchema.parse(JSON.parse(stdout)).version;
    } catch {
        return null;
    }
}

/** Returns the running release version, target release when known, and the branch checker's state. */
export async function applicationDeploymentStatus({
    path = process.env.MONITORING_DEPLOYMENT_STATUS_FILE?.trim() ||
        resolve(homedir(), '.local', 'state', 'medqueue-branch-check', 'status.json'),
    releasePath = releaseFile,
    repo = process.env.MONITORING_DEPLOYMENT_REPO?.trim() || resolve(homedir(), 'medqueue-repo'),
    now = Date.now(),
} = {}): Promise<DeploymentStatus> {
    const release = await readRelease(releasePath);
    const unavailable = {
        currentVersion: commitId(release?.revision ?? undefined)?.slice(0, 12) ?? null,
        currentReleaseVersion: release?.version ?? null,
        targetVersion: null,
        targetReleaseVersion: null,
        state: 'unavailable',
    } as const;
    try {
        const report = reportSchema.parse(JSON.parse(await readFile(path, 'utf8')));
        const deployed = commitId(report.deployed_commit);
        const remote = commitId(report.remote_commit);
        const current = {
            ...unavailable,
            currentVersion: release ? unavailable.currentVersion : (deployed?.slice(0, 12) ?? null),
        };
        const checkedAt = Date.parse(report.checked_at);
        const checkerTimeoutMs = 45 * 60_000;
        if (!remote || report.status !== 'ok' || !Number.isFinite(checkedAt) || now - checkedAt >= checkerTimeoutMs) {
            return current;
        }

        const running = report.deployment_status === 'running';
        if (!running && deployed === remote) return { ...current, state: 'up-to-date' };

        const failed = report.deployment_status === 'failed' && report.failed_commit === remote;
        return {
            ...current,
            targetVersion: remote.slice(0, 12),
            targetReleaseVersion: await versionAtRevision(repo, remote),
            state: running ? 'deploying' : failed ? 'failed' : 'pending',
        };
    } catch {
        return unavailable;
    }
}
