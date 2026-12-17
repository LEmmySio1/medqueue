import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./version-develop.mjs', import.meta.url));

function fixture(context) {
    const cwd = mkdtempSync(join(tmpdir(), 'medqueue-version-'));
    context.after(() => rmSync(cwd, { recursive: true, force: true }));
    const git = (...args) => execFileSync('git', args, { cwd, stdio: 'pipe', encoding: 'utf8' }).trim();
    const path = join(cwd, 'package.json');
    const writeManifest = (version, extra) =>
        writeFileSync(path, `${JSON.stringify({ name: 'fixture', version, ...extra }, null, 4)}\n`);
    const commit = (...message) => git('commit', '--allow-empty', '-m', message[0], ...message.slice(1));

    git('init', '-b', 'develop');
    git('config', 'user.name', 'Test');
    git('config', 'user.email', 'test@example.invalid');
    git('config', 'commit.gpgsign', 'false');
    writeManifest('1.1.4');
    git('add', 'package.json');
    commit('Set release baseline');

    const execute = (...args) => execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }).trim();
    const run = () => {
        execute();
        return JSON.parse(readFileSync(path, 'utf8')).version;
    };
    return { git, commit, run, execute, writeManifest };
}

test('patches a fix and does not bump again after the version commit', (context) => {
    const { git, commit, run } = fixture(context);
    commit('fix(booking): validate appointment time');
    assert.equal(run(), '1.1.5');
    git('add', 'package.json');
    commit('chore(release): bump version to 1.1.5');
    assert.equal(run(), '1.1.5');
    assert.equal(git('status', '--porcelain'), '');
});

test('counts each pending develop change once and detects a feature inside a merge', (context) => {
    const { git, commit, run } = fixture(context);
    commit('fix: correct date formatting');
    git('switch', '-c', 'feature');
    commit('feat(schedule): support weekly duty schedules');
    commit('fix: handle empty schedules');
    git('switch', 'develop');
    git('merge', '--no-ff', '-m', 'Merge pull request #1 from feature', 'feature');
    commit('docs: explain scheduling');
    assert.equal(run(), '1.2.1');
});

test('recognizes squash subjects and GitHub merge titles', (context) => {
    const { git, commit, run } = fixture(context);
    commit('feat: add a booking calendar (#2)');
    git('switch', '-c', 'feature');
    commit('Add the patient timeline');
    git('switch', 'develop');
    git(
        'merge',
        '--no-ff',
        '-m',
        'Merge pull request #3 from feature',
        '-m',
        'feat(patient): add a timeline',
        'feature',
    );
    assert.equal(run(), '1.3.0');
});

test('uses a manual version as the new baseline and ignores nested version changes', (context) => {
    const { git, commit, run, writeManifest } = fixture(context);
    commit('feat: previous release change');
    writeManifest('2.0.0');
    git('add', 'package.json');
    commit('Release 2.0.0');
    commit('fix: adjust visit confirmation');
    writeManifest('2.0.0', { metadata: { version: '5.0.0' } });
    git('add', 'package.json');
    commit('chore: add tool metadata');
    assert.equal(run(), '2.0.2');
});

test('previews a historical range without writing the manifest', (context) => {
    const { git, commit, execute } = fixture(context);
    const firstDeployment = git('rev-parse', 'HEAD');
    commit('feat: add appointment reminders');
    commit('fix: correct reminder timing');

    assert.equal(execute('--preview-from', firstDeployment, '1.0.0'), '1.1.1');
    assert.equal(git('status', '--porcelain'), '');
});
