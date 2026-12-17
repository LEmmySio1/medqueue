import { assert, expect, test } from 'vitest';
import { managedUploadDirectory, transferUpload } from '../../src/app/services/FileStorage.ts';

test('uses the fixed public upload folders for managed and template files', () => {
    assert.match(managedUploadDirectory('files'), /src[\\/]public[\\/]uploads[\\/]files$/);
    assert.match(managedUploadDirectory('templates'), /src[\\/]public[\\/]uploads[\\/]templates$/);
});

test('copies then removes a temporary upload when source and destination are on different volumes', async () => {
    const calls = [];
    await transferUpload('C:/temp/upload', 'D:/storage/file.pdf', {
        rename: async () => {
            throw Object.assign(new Error('Cross-device link'), { code: 'EXDEV' });
        },
        copyFile: async (source, destination) => calls.push(['copy', source, destination]),
        remove: async (path) => calls.push(['remove', path]),
    });

    assert.deepEqual(calls, [
        ['copy', 'C:/temp/upload', 'D:/storage/file.pdf'],
        ['remove', 'C:/temp/upload'],
    ]);
});

test('preserves unexpected move errors', async () => {
    await expect(
        transferUpload('source', 'destination', {
            rename: async () => {
                throw Object.assign(new Error('Permission denied'), { code: 'EACCES' });
            },
            copyFile: async () => assert.fail('copy should not be called'),
            remove: async () => assert.fail('remove should not be called'),
        }),
    ).rejects.toMatchObject({ code: 'EACCES' });
});
