import { execFileSync } from 'node:child_process';
import { cp, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspaceRoot = resolve(packageRoot, '../..');
const sourceDirectory = resolve(packageRoot, 'src/database/seeds/json');
const outputDirectory = resolve(packageRoot, 'dist/database/seeds/json');
const productionProfile = resolve(packageRoot, '.env.prod');
const outputProfile = resolve(packageRoot, 'dist/.env');

const { version } = JSON.parse(await readFile(resolve(workspaceRoot, 'package.json'), 'utf8'));
if (typeof version !== 'string' || !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)) {
    throw new Error('The workspace package.json must provide a major.minor.patch release version.');
}

let revision = null;
const gitOptions = { cwd: workspaceRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
try {
    const changes = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], gitOptions);
    if (!changes) revision = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], gitOptions).trim();
} catch {
    // A build from a source archive or container can still carry the release version.
}

await cp(sourceDirectory, outputDirectory, { recursive: true, force: true });
await cp(productionProfile, outputProfile, { force: true });
await writeFile(resolve(packageRoot, 'dist/release.json'), `${JSON.stringify({ version, revision })}\n`);
