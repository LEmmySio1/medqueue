import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const featurePattern = /^feat(?:\([^)]+\))?!?:\s/i;

function latestVersionCommit() {
    const versionCommits = git(
        'log',
        '--first-parent',
        '--diff-merges=first-parent',
        '--no-patch',
        '--format=%H',
        '-G',
        '^[[:space:]]*"version"[[:space:]]*:',
        '--',
        'package.json',
    );
    return versionCommits.split(/\r?\n/).find((commit) => {
        if (!commit) return false;
        const parent = git('log', '-1', '--format=%P', commit).split(' ')[0];
        if (!parent || !git('ls-tree', '--name-only', parent, '--', 'package.json')) return true;

        const current = JSON.parse(git('show', `${commit}:package.json`));
        const previous = JSON.parse(git('show', `${parent}:package.json`));
        return current.version !== previous.version;
    });
}

function calculateVersion(version, baseline) {
    if (typeof version !== 'string' || !versionPattern.test(version)) {
        throw new Error('The starting version must use major.minor.patch.');
    }
    const pending = git('rev-list', '--first-parent', '--reverse', `${baseline}..HEAD`);
    if (!pending) return version;

    let [major, minor, patch] = version.split('.').map(BigInt);
    for (const commit of pending.split(/\r?\n/)) {
        const subjects = git('log', '--format=%s', `${commit}^..${commit}`).split(/\r?\n/);
        const [subject, pullRequestTitle] = git('show', '-s', '--format=%s%n%b', commit).split(/(?:\r?\n)+/);
        const feature =
            subjects.some((message) => featurePattern.test(message)) ||
            (subject.startsWith('Merge pull request #') && featurePattern.test(pullRequestTitle ?? ''));

        if (feature) {
            minor += 1n;
            patch = 0n;
        } else {
            patch += 1n;
        }
    }
    return `${major}.${minor}.${patch}`;
}

const args = process.argv.slice(2);
if (args.length) {
    const [flag, ref, version] = args;
    if (args.length !== 3 || flag !== '--preview-from') {
        throw new Error(
            'Usage: node scripts/version-develop.mjs [--preview-from <deployed-commit> <starting-version>]',
        );
    }
    const baseline = git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`);
    if (!git('rev-list', '--first-parent', 'HEAD').split(/\r?\n/).includes(baseline)) {
        throw new Error('The deployed commit must be on the checked-out branch’s first-parent history.');
    }
    console.log(calculateVersion(version, baseline));
} else {
    const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
    const baseline = latestVersionCommit();
    if (!baseline)
        throw new Error('Could not find the current version in develop history. Fetch the full branch history.');

    const version = calculateVersion(manifest.version, baseline);
    if (version !== manifest.version) {
        manifest.version = version;
        writeFileSync('package.json', `${JSON.stringify(manifest, null, 4)}\n`);
        console.log(`Calculated release version ${version}.`);
    }
}
