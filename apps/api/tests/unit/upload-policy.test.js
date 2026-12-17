import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assert, test } from 'vitest';
import { defaultUploadPolicy, readUploadPolicy } from '../../src/app/services/UploadPolicy.ts';

test('upload policy falls back safely when its configured path is a directory', async () => {
    const previousPath = process.env.UPLOAD_POLICY_PATH;
    const directory = await mkdtemp(join(tmpdir(), 'medqueue-upload-policy-'));
    process.env.UPLOAD_POLICY_PATH = directory;
    try {
        const result = await readUploadPolicy();
        assert.equal(result.persistent, false);
        assert.deepEqual(result.policy, defaultUploadPolicy);
    } finally {
        if (previousPath === undefined) delete process.env.UPLOAD_POLICY_PATH;
        else process.env.UPLOAD_POLICY_PATH = previousPath;
        await rm(directory, { recursive: true, force: true });
    }
});
