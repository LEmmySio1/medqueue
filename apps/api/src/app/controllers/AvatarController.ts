import type { Request, Response } from 'express';
import formidable, { type File } from 'formidable';
import { rm } from 'node:fs/promises';
import { eq, sql } from 'drizzle-orm';
import { MakeHttpResponse } from '@medqueue/utils';
import { dbConnection } from '../../database/database.ts';
import { users } from '../../database/migrations/schema.ts';
import {
    avatarAssetIdFromUrl,
    avatarFilePath,
    avatarSizes,
    avatarUrlFor,
    createAvatarRenditions,
    removeAvatarRenditions,
    type AvatarSize,
} from '../services/AvatarService.ts';
import { initialsAvatarSeed, initialsAvatarSvg } from '../services/InitialsAvatar.ts';

const maxAvatarBytes = 5 * 1024 * 1024;
const avatarMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function isWebRequest(request: Request): boolean {
    const origin = request.get('origin');
    return (
        !!origin &&
        (process.env.CORS_ORIGIN ?? 'http://localhost:3710').split(',').some((allowed) => allowed.trim() === origin)
    );
}

function requestedSize(value: unknown): AvatarSize | undefined {
    const parsed = Number(value);
    return avatarSizes.includes(parsed as AvatarSize) ? (parsed as AvatarSize) : undefined;
}

/** Manages the authenticated user's private avatar assets. */
export default class AvatarController {
    /** Returns a public, generated SVG avatar showing up to two initials from the supplied seed. */
    static initials(request: Request, response: Response): void {
        const seed = initialsAvatarSeed(request.query.seed);
        if (!seed) {
            MakeHttpResponse(
                response,
                'Provide a seed containing letters or numbers, up to 120 characters.',
                true,
                null,
                400,
            );
            return;
        }
        response.set({
            'Cache-Control': 'no-store',
            'Content-Type': 'image/svg+xml; charset=utf-8',
            Vary: 'Origin',
        });
        response.send(initialsAvatarSvg(seed));
    }

    /** Saves one validated image as private 64px, 128px, and 256px JPEG renditions. */
    static async upload(request: Request, response: Response): Promise<void> {
        if (!isWebRequest(request)) {
            response
                .status(403)
                .json({ message: 'Avatar uploads are accepted only from the MedQueue web application.' });
            return;
        }
        const form = formidable({
            maxFiles: 1,
            maxFileSize: maxAvatarBytes,
            maxTotalFileSize: maxAvatarBytes,
            filter: ({ mimetype }) => !!mimetype && avatarMimeTypes.has(mimetype),
        });
        let file: File | undefined;
        try {
            const [, files] = await form.parse(request);
            const uploaded = files.avatar;
            file = uploaded?.length === 1 ? uploaded[0] : undefined;
            if (!file || file.size > maxAvatarBytes) {
                MakeHttpResponse(response, 'Upload one image no larger than 5 MB.', true, null, 400);
                return;
            }
            const assetId = await createAvatarRenditions(file.filepath);
            const [account] = await dbConnection
                .select({ avatarUrl: users.avatarUrl })
                .from(users)
                .where(eq(users.id, request.authenticatedUser!.userId))
                .limit(1);
            if (!account) {
                await removeAvatarRenditions(assetId);
                MakeHttpResponse(response, 'Account not found.', true, null, 404);
                return;
            }
            await dbConnection
                .update(users)
                .set({ avatarUrl: avatarUrlFor(assetId), updatedAt: new Date() })
                .where(eq(users.id, request.authenticatedUser!.userId));
            const previousAssetId = avatarAssetIdFromUrl(account.avatarUrl);
            if (previousAssetId) await removeAvatarRenditions(previousAssetId);
            MakeHttpResponse(response, 'Avatar updated.', false, { avatarUrl: avatarUrlFor(assetId) }, 200);
        } catch (error) {
            if (error instanceof formidable.errors.default) {
                MakeHttpResponse(response, 'Upload one image no larger than 5 MB.', true, null, 400);
                return;
            }
            if (error instanceof Error && error.message === 'Use a JPEG, PNG, or WebP image.') {
                MakeHttpResponse(response, error.message, true, null, 400);
                return;
            }
            throw error;
        } finally {
            if (file?.filepath) await rm(file.filepath, { force: true });
        }
    }

    /** Renders an authenticated user's avatar or an avatar from a facility-shared search result. */
    static async render(request: Request, response: Response): Promise<void> {
        if (!isWebRequest(request)) {
            response.status(403).json({ message: 'Avatar images are available only to the MedQueue web application.' });
            return;
        }
        const size = requestedSize(request.query.size ?? 128);
        const assetId = typeof request.params.assetId === 'string' ? request.params.assetId : '';
        if (!size || !/^[a-f0-9-]{36}$/i.test(assetId)) {
            MakeHttpResponse(response, 'Provide a supported avatar size.', true, null, 400);
            return;
        }
        const [account] = await dbConnection
            .select({ id: users.id })
            .from(users)
            .where(eq(users.avatarUrl, avatarUrlFor(assetId)))
            .limit(1);
        if (!account) {
            response.status(404).json({ message: 'Avatar not found.' });
            return;
        }
        const currentUser = request.authenticatedUser!;
        const isOwner = account.id === currentUser.userId;
        const isRoot = currentUser.role === 'root';
        const sharedFacility = await dbConnection.execute(sql`
            select 1
            from (
                select df.facility_id
                from doctors requester_doctor
                join doctor_facilities df on df.doctor_id = requester_doctor.id and df.is_active = true
                where requester_doctor.user_id = ${currentUser.userId}
                union
                select sf.facility_id
                from staff_facilities sf
                where sf.user_id = ${currentUser.userId} and sf.is_active = true
            ) requester_facilities
            join (
                select df.facility_id
                from doctors target_doctor
                join doctor_facilities df on df.doctor_id = target_doctor.id and df.is_active = true
                where target_doctor.user_id = ${account.id}
                union
                select a.facility_id
                from appointments a
                where a.patient_user_id = ${account.id} and a.deleted_at is null
            ) target_facilities on target_facilities.facility_id = requester_facilities.facility_id
            limit 1
        `);
        if (!isOwner && !isRoot && !sharedFacility.rows[0]) {
            response.status(404).json({ message: 'Avatar not found.' });
            return;
        }
        response.set({
            'Cache-Control': 'private, max-age=3600',
            'Content-Type': 'image/jpeg',
            Vary: 'Origin, Authorization',
        });
        response.sendFile(avatarFilePath(assetId, size), (error) => {
            const statusCode = (error as { statusCode?: number } | undefined)?.statusCode;
            if (error && !response.headersSent) response.status(statusCode === 404 ? 404 : 500).end();
        });
    }
}
