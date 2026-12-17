import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const avatarSizes = [64, 128, 256] as const;
export type AvatarSize = (typeof avatarSizes)[number];

const avatarDirectory = path.resolve(process.cwd(), 'src/public/uploads/avatars');
const avatarUrlPrefix = '/api/avatars/';

export const avatarUrlFor = (assetId: string) => `${avatarUrlPrefix}${assetId}`;

export const avatarAssetIdFromUrl = (value: string | null): string | undefined => {
    const assetId = value?.startsWith(avatarUrlPrefix) ? value.slice(avatarUrlPrefix.length) : '';
    return /^[a-f0-9-]{36}$/i.test(assetId) ? assetId : undefined;
};

export const avatarFilePath = (assetId: string, size: AvatarSize) =>
    path.join(avatarDirectory, `${assetId}-${size}.jpg`);

/** Creates private square avatar renditions after validating the actual image payload. */
export async function createAvatarRenditions(sourcePath: string): Promise<string> {
    const source = sharp(sourcePath, { limitInputPixels: 16_000_000 }).rotate();
    const metadata = await source.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '')) throw new Error('Use a JPEG, PNG, or WebP image.');
    const assetId = randomUUID();
    await mkdir(avatarDirectory, { recursive: true });
    await Promise.all(
        avatarSizes.map((size) =>
            source
                .clone()
                .resize(size, size, { fit: 'cover', position: 'attention' })
                .jpeg({ quality: 88, progressive: true })
                .toFile(avatarFilePath(assetId, size)),
        ),
    );
    return assetId;
}

/** Removes all private renditions for a replaced avatar. */
export async function removeAvatarRenditions(assetId: string): Promise<void> {
    await Promise.all(avatarSizes.map((size) => rm(avatarFilePath(assetId, size), { force: true })));
}
