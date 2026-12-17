import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, assert, test } from 'vitest';
import { directorySizeBytes } from '../../src/app/services/ApplicationResourceUsage.ts';

const temporaryDirectories: string[] = [];

afterEach(async () => {
    await Promise.all(
        temporaryDirectories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })),
    );
});

test('directorySizeBytes sums only files in the application directory tree', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'medqueue-resource-usage-'));
    temporaryDirectories.push(directory);
    await mkdir(join(directory, 'nested'));
    await writeFile(join(directory, 'index.js'), 'api');
    await writeFile(join(directory, 'nested', 'asset.js'), 'web');

    assert.equal(await directorySizeBytes(directory), 6);
});
