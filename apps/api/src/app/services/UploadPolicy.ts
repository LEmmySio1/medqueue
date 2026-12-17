import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export type UploadPolicy = { maxBytes: number; maxActiveFiles: number; allowed: Record<string, string[]> };
export const defaultUploadPolicy: UploadPolicy = {
    maxBytes: 5 * 1024 * 1024,
    maxActiveFiles: 50,
    allowed: {
        document: [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/rtf',
            'application/vnd.oasis.opendocument.text',
        ],
        spreadsheet: [
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.oasis.opendocument.spreadsheet',
            'text/csv',
            'text/tab-separated-values',
        ],
        presentation: [
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/vnd.oasis.opendocument.presentation',
        ],
        medicalRecord: ['application/dicom', 'application/xml', 'application/hl7-v2'],
        image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/tiff'],
        text: ['text/plain'],
        data: ['application/json', 'application/javascript'],
        video: ['video/mp4', 'video/webm'],
        audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
    },
};
const policyPath = () => process.env.UPLOAD_POLICY_PATH;
export async function readUploadPolicy(): Promise<{ policy: UploadPolicy; persistent: boolean }> {
    const path = policyPath();
    if (!path) return { policy: defaultUploadPolicy, persistent: false };
    try {
        if (!(await stat(path)).isFile()) return { policy: defaultUploadPolicy, persistent: false };
        return { policy: { ...defaultUploadPolicy, ...JSON.parse(await readFile(path, 'utf8')) }, persistent: true };
    } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT')
            return { policy: defaultUploadPolicy, persistent: true };
        throw error;
    }
}
export async function writeUploadPolicy(policy: UploadPolicy): Promise<void> {
    const path = policyPath();
    if (!path) throw new Error('Persistent upload policy storage is not configured.');
    if (
        !Number.isInteger(policy.maxBytes) ||
        policy.maxBytes < 1 ||
        policy.maxBytes > 100 * 1024 * 1024 ||
        !Number.isInteger(policy.maxActiveFiles) ||
        policy.maxActiveFiles < 1 ||
        policy.maxActiveFiles > 10_000
    )
        throw new Error('Upload policy limits are invalid.');
    if (
        Object.values(policy.allowed)
            .flat()
            .some((mime) => !/^[\w.+-]+\/[\w.+-]+$/.test(mime))
    )
        throw new Error('Upload policy contains an invalid MIME type.');
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.tmp-${process.pid}`;
    await writeFile(temporary, JSON.stringify(policy, null, 2), { encoding: 'utf8', mode: 0o600 });
    await rename(temporary, path);
}
