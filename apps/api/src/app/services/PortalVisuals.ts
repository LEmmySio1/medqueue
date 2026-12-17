import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Global presentation controls for the administrator and root portals. */
export type PortalVisuals = {
    showAdminPageHeaders: boolean;
    showRootPageHeaders: boolean;
    themeSwitchingEnabled: boolean;
};

export const defaultPortalVisuals: PortalVisuals = {
    showAdminPageHeaders: true,
    showRootPageHeaders: true,
    themeSwitchingEnabled: true,
};

const visualsPath = () => process.env.PORTAL_VISUALS_PATH;

/** Reads the deployment-owned portal visual configuration without exposing its storage location. */
export async function readPortalVisuals(): Promise<{ visuals: PortalVisuals; persistent: boolean }> {
    const path = visualsPath();
    if (!path) return { visuals: defaultPortalVisuals, persistent: false };
    try {
        if (!(await stat(path)).isFile()) return { visuals: defaultPortalVisuals, persistent: false };
        return { visuals: { ...defaultPortalVisuals, ...JSON.parse(await readFile(path, 'utf8')) }, persistent: true };
    } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT')
            return { visuals: defaultPortalVisuals, persistent: true };
        throw error;
    }
}

/** Validates and atomically persists root-managed portal visual configuration. */
export async function writePortalVisuals(visuals: PortalVisuals): Promise<void> {
    const path = visualsPath();
    if (!path) throw new Error('Persistent portal visual storage is not configured.');
    if (
        typeof visuals.showAdminPageHeaders !== 'boolean' ||
        typeof visuals.showRootPageHeaders !== 'boolean' ||
        typeof visuals.themeSwitchingEnabled !== 'boolean'
    )
        throw new Error('Portal visual settings are invalid.');
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.tmp-${process.pid}`;
    await writeFile(temporary, JSON.stringify(visuals, null, 2), { encoding: 'utf8', mode: 0o600 });
    await rename(temporary, path);
}
