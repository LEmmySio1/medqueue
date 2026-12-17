import { copyFile, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

type FileOperations = {
    rename: (source: string, destination: string) => Promise<void>;
    copyFile: (source: string, destination: string) => Promise<void>;
    remove: (path: string) => Promise<void>;
};

const filesystemOperations: FileOperations = {
    rename,
    copyFile,
    remove: (path) => rm(path, { force: true }),
};

export const managedUploadsRoot = resolve(process.cwd(), 'src', 'public', 'uploads');

/** Returns the fixed private storage directory for a managed upload category. */
export const managedUploadDirectory = (bucket: 'files' | 'templates'): string => join(managedUploadsRoot, bucket);

/** Moves an upload into managed storage, including between Windows volumes. */
export async function transferUpload(
    source: string,
    destination: string,
    operations: FileOperations = filesystemOperations,
): Promise<void> {
    try {
        await operations.rename(source, destination);
    } catch (error: unknown) {
        if (!(error instanceof Error) || !('code' in error) || error.code !== 'EXDEV') throw error;
        await operations.copyFile(source, destination);
        await operations.remove(source);
    }
}
