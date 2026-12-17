import { lstat, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const cacheLifetimeMs = 60_000;
let cachedDiskUsage: { expiresAt: number; bytes: number } | undefined;

/** Measures a directory tree without following links outside the application deployment. */
export async function directorySizeBytes(directory: string): Promise<number> {
    try {
        const entries = await readdir(directory, { withFileTypes: true });
        const sizes = await Promise.all(
            entries.map(async (entry) => {
                const path = resolve(directory, entry.name);
                if (entry.isSymbolicLink()) return 0;
                if (entry.isDirectory()) return directorySizeBytes(path);
                if (!entry.isFile()) return 0;
                return (await lstat(path)).size;
            }),
        );
        return sizes.reduce((total, size) => total + size, 0);
    } catch {
        return 0;
    }
}

/** Returns the API process memory and API/web deployment footprint without exposing host capacity. */
export async function applicationResourceUsage(): Promise<{ ramUsedBytes: number; diskUsedBytes: number }> {
    const now = Date.now();
    if (!cachedDiskUsage || cachedDiskUsage.expiresAt <= now) {
        const apiDirectory = process.cwd();
        const webDirectory = process.env.MONITORING_WEB_ROOT?.trim() || resolve(apiDirectory, '..', 'web');
        const directories = [...new Set([apiDirectory, webDirectory])];
        const sizes = await Promise.all(directories.map(directorySizeBytes));
        cachedDiskUsage = { bytes: sizes.reduce((total, size) => total + size, 0), expiresAt: now + cacheLifetimeMs };
    }

    return { ramUsedBytes: process.memoryUsage().rss, diskUsedBytes: cachedDiskUsage.bytes };
}
