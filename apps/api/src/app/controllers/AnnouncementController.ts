import type { Request, Response } from 'express';
import formidable, { type File } from 'formidable';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { sql } from 'drizzle-orm';
import { MakeHttpResponse } from '@medqueue/utils';
import { dbConnection } from '../../database/database.ts';
import { safeHtml } from '../services/HtmlSanitizer.ts';

export { safeHtml };

const positiveId = (value: unknown) => {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
};

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const announcementAssetDirectory = resolve(process.cwd(), 'src', 'public', 'uploads', 'announcements');
const announcementAssetMimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const announcementAssetId = (value: unknown) =>
    typeof value === 'string' && /^[a-f0-9-]{36}\.(?:jpe?g|png|webp|gif|pdf|docx|xlsx|pptx)$/i.test(value)
        ? value
        : undefined;

function announcementAssetMime(bytes: Buffer, extension: string): string | undefined {
    if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
    if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (bytes.subarray(0, 6).toString() === 'GIF87a' || bytes.subarray(0, 6).toString() === 'GIF89a')
        return 'image/gif';
    if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
    if (extension === '.pdf' && bytes.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
    if (bytes.subarray(0, 4).toString() === 'PK\x03\x04') {
        if (extension === '.docx' && bytes.includes(Buffer.from('word/'))) return announcementAssetMimeTypes[extension];
        if (extension === '.xlsx' && bytes.includes(Buffer.from('xl/'))) return announcementAssetMimeTypes[extension];
        if (extension === '.pptx' && bytes.includes(Buffer.from('ppt/'))) return announcementAssetMimeTypes[extension];
    }
    return undefined;
}

async function accessesFacility(request: Request, facilityId: number): Promise<boolean> {
    if (request.authenticatedUser!.role === 'root') return true;
    if (request.authenticatedUser!.role === 'doctor') {
        const result = await dbConnection.execute(
            sql`select 1 from doctor_facilities df join doctors d on d.id = df.doctor_id where d.user_id = ${request.authenticatedUser!.userId} and df.facility_id = ${facilityId} and df.is_active = true limit 1`,
        );
        return Boolean(result.rows[0]);
    }
    const result = await dbConnection.execute(
        sql`select 1 from staff_facilities where user_id = ${request.authenticatedUser!.userId} and facility_id = ${facilityId} and is_active = true limit 1`,
    );
    return Boolean(result.rows[0]);
}

function announcementRows(
    facilityId?: number,
    alertsOnly = false,
    allFacilities = false,
    unreadForUserId?: number,
    scheduledOnly = false,
) {
    const scope = allFacilities
        ? sql`true`
        : facilityId
          ? scheduledOnly
              ? sql`a.facility_id = ${facilityId}`
              : sql`(a.facility_id = ${facilityId} or a.facility_id is null)`
          : sql`a.facility_id is null`;
    const typeScope = alertsOnly ? sql`and t.code in ('notice', 'emergency')` : sql``;
    const publishedScope = alertsOnly
        ? sql`and a.published_at <= now() and a.published_at >= now() - interval '3 days'`
        : scheduledOnly
          ? sql`and a.published_at > now()`
          : sql`and a.published_at <= now()`;
    const readJoin = unreadForUserId
        ? sql`left join announcement_reads ar on ar.announcement_id = a.id and ar.user_id = ${unreadForUserId}`
        : sql``;
    const unreadScope = unreadForUserId ? sql`and ar.announcement_id is null` : sql``;
    return sql`select a.id, a.title, a.html_content as "htmlContent", a.published_at as "publishedAt", a.facility_id as "facilityId", f.name as "facilityName", t.code as type, t.name as "typeName", t.description as "typeDescription", t.icon as "typeIcon", u.display_name as "creatorName", u.avatar_url as "creatorAvatarUrl" from announcements a join announcement_types t on t.id = a.announcement_type_id join users u on u.id = a.created_by_user_id left join facilities f on f.id = a.facility_id ${readJoin} where a.deleted_at is null and ${scope} ${typeScope} ${publishedScope} ${unreadScope} order by a.published_at desc, a.id desc`;
}

function announcementById(announcementId: number, facilityId?: number, allFacilities = false) {
    const scope = allFacilities
        ? sql`true`
        : facilityId
          ? sql`(a.facility_id = ${facilityId} or a.facility_id is null)`
          : sql`a.facility_id is null`;
    return sql`select a.id, a.title, a.html_content as "htmlContent", a.published_at as "publishedAt", a.facility_id as "facilityId", f.name as "facilityName", t.code as type, t.name as "typeName", t.description as "typeDescription", t.icon as "typeIcon", u.display_name as "creatorName", u.avatar_url as "creatorAvatarUrl" from announcements a join announcement_types t on t.id = a.announcement_type_id join users u on u.id = a.created_by_user_id left join facilities f on f.id = a.facility_id where a.id = ${announcementId} and a.deleted_at is null and a.published_at <= now() and ${scope} limit 1`;
}

/** Handles authorized publishing, scheduling, and display of portal announcements. */
export default class AnnouncementController {
    /** Saves a validated announcement image or PDF outside the managed-file system. */
    static async uploadAsset(request: Request, response: Response): Promise<void> {
        const form = formidable({ maxFiles: 1, maxFileSize: 10 * 1024 * 1024, maxTotalFileSize: 10 * 1024 * 1024 });
        let file: File | undefined;
        let storedPath: string | undefined;
        try {
            const [, files] = await form.parse(request);
            file = files.file?.length === 1 ? files.file[0] : undefined;
            if (!file) {
                MakeHttpResponse(
                    response,
                    'Select one supported image or document no larger than 10 MB.',
                    true,
                    null,
                    400,
                );
                return;
            }
            const originalFilename = basename(file.originalFilename || 'attachment');
            const extension = extname(originalFilename).toLowerCase();
            const bytes = await readFile(file.filepath);
            const mimeType = announcementAssetMime(bytes, extension);
            if (
                !announcementAssetMimeTypes[extension] ||
                !mimeType ||
                mimeType !== announcementAssetMimeTypes[extension]
            ) {
                MakeHttpResponse(
                    response,
                    'Use a JPEG, PNG, WebP, GIF, PDF, DOCX, XLSX, or PPTX file whose content matches its extension.',
                    true,
                    null,
                    400,
                );
                return;
            }
            const filename = `${randomUUID()}${extension}`;
            await mkdir(announcementAssetDirectory, { recursive: true });
            storedPath = join(announcementAssetDirectory, filename);
            await rm(storedPath, { force: true });
            await writeFile(storedPath, bytes, { flag: 'wx' });
            MakeHttpResponse(
                response,
                'Announcement asset uploaded.',
                false,
                {
                    originalFilename,
                    mimeType,
                    url: `/api/announcement-assets/${filename}`,
                },
                201,
            );
            storedPath = undefined;
        } finally {
            if (file?.filepath) await rm(file.filepath, { force: true }).catch(() => undefined);
            if (storedPath) await rm(storedPath, { force: true }).catch(() => undefined);
        }
    }

    /** Delivers a validated announcement asset with a non-executable content type. */
    static asset(request: Request, response: Response): void {
        const filename = announcementAssetId(request.params.filename);
        if (!filename) {
            response.status(404).end();
            return;
        }
        const fullPath = resolve(announcementAssetDirectory, filename);
        if (
            !fullPath.startsWith(`${announcementAssetDirectory}\\`) &&
            !fullPath.startsWith(`${announcementAssetDirectory}/`)
        ) {
            response.status(404).end();
            return;
        }
        const extension = extname(filename).toLowerCase();
        const mimeType = announcementAssetMimeTypes[extension];
        response.set({
            'Cache-Control': 'public, max-age=31536000, immutable',
            'Content-Type': mimeType,
            'Content-Disposition': mimeType.startsWith('image/') ? 'inline' : 'attachment',
            'X-Content-Type-Options': 'nosniff',
            // Public images only: the portal on another origin must be able to embed them.
            ...(mimeType.startsWith('image/') ? { 'Cross-Origin-Resource-Policy': 'cross-origin' } : {}),
        });
        response.sendFile(fullPath, (error) => {
            if (error && !response.headersSent) response.status(404).end();
        });
    }

    static async types(_request: Request, response: Response): Promise<void> {
        const result = await dbConnection.execute(
            sql`select id, code, name, description, icon from announcement_types order by id`,
        );
        MakeHttpResponse(response, 'Announcement types retrieved.', false, result.rows, 200);
    }

    static async facilities(_request: Request, response: Response): Promise<void> {
        const result = await dbConnection.execute(
            sql`select id, name from facilities where is_active = true order by name`,
        );
        MakeHttpResponse(response, 'Facilities retrieved.', false, result.rows, 200);
    }

    static async listAdmin(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId || !(await accessesFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const scheduled = request.query.scheduled === 'true';
        if (scheduled && request.authenticatedUser!.role !== 'admin') {
            response.status(403).json({ message: 'Only facility administrators can view scheduled announcements.' });
            return;
        }
        const result = await dbConnection.execute(announcementRows(facilityId, false, false, undefined, scheduled));
        MakeHttpResponse(response, 'Facility announcements retrieved.', false, result.rows, 200);
    }

    static async listRoot(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const scheduled = request.query.scheduled === 'true';
        const result = await dbConnection.execute(
            scheduled
                ? announcementRows(facilityId, false, !facilityId, undefined, true)
                : announcementRows(facilityId, false, !facilityId),
        );
        MakeHttpResponse(response, 'Network announcements retrieved.', false, result.rows, 200);
    }

    static async detailAdmin(request: Request, response: Response): Promise<void> {
        const announcementId = positiveId(request.params.id);
        const facilityId = positiveId(request.query.facilityId);
        if (!announcementId || !facilityId || !(await accessesFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(announcementById(announcementId, facilityId));
        if (!result.rows[0]) {
            response.status(404).json({ message: 'Announcement not found.' });
            return;
        }
        MakeHttpResponse(response, 'Announcement retrieved.', false, result.rows[0], 200);
    }

    static async detailRoot(request: Request, response: Response): Promise<void> {
        const announcementId = positiveId(request.params.id);
        const facilityId = positiveId(request.query.facilityId);
        if (!announcementId) {
            response.status(404).json({ message: 'Announcement not found.' });
            return;
        }
        const result = await dbConnection.execute(announcementById(announcementId, facilityId, !facilityId));
        if (!result.rows[0]) {
            response.status(404).json({ message: 'Announcement not found.' });
            return;
        }
        MakeHttpResponse(response, 'Announcement retrieved.', false, result.rows[0], 200);
    }

    static async alerts(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (facilityId && !(await accessesFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(
            announcementRows(facilityId, true, false, request.authenticatedUser!.userId),
        );
        MakeHttpResponse(response, 'Active announcement alerts retrieved.', false, result.rows, 200);
    }

    /** Persists a recipient's acknowledgement so an active alert no longer reappears for that user. */
    static async markAlertRead(request: Request, response: Response): Promise<void> {
        const announcementId = positiveId(request.params.id);
        const facilityId = positiveId(request.query.facilityId);
        const isRoot = request.authenticatedUser!.role === 'root';

        const canAccess = isRoot || (Boolean(facilityId) && (await accessesFacility(request, facilityId!)));
        if (!announcementId || !canAccess) {
            response.status(403).json({ message: 'You do not have access to this announcement.' });
            return;
        }

        const scope = isRoot ? sql`true` : sql`(a.facility_id = ${facilityId!} or a.facility_id is null)`;
        const announcement = await dbConnection.execute(sql`
            select 1
            from announcements a
            join announcement_types t on t.id = a.announcement_type_id
            where a.id = ${announcementId}
              and a.deleted_at is null
              and a.published_at <= now()
              and a.published_at >= now() - interval '3 days'
              and t.code in ('notice', 'emergency')
              and ${scope}
            limit 1
        `);
        if (!announcement.rows[0]) {
            response.status(404).json({ message: 'Active announcement alert not found.' });
            return;
        }

        await dbConnection.execute(sql`
            insert into announcement_reads (announcement_id, user_id)
            values (${announcementId}, ${request.authenticatedUser!.userId})
            on conflict (announcement_id, user_id) do update set read_at = now()
        `);
        MakeHttpResponse(response, 'Announcement alert marked as read.', false, null, 200);
    }

    static async create(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const typeId = positiveId(body.announcementTypeId);
        const facilityId = positiveId(body.facilityId);
        const title = text(body.title, 160);
        const htmlContent = safeHtml(body.htmlContent);
        const scheduledFor = typeof body.scheduledFor === 'string' ? new Date(body.scheduledFor) : undefined;
        const publishNow = body.publishNow === true;
        if (
            !typeId ||
            !title ||
            !htmlContent ||
            (!publishNow && (!scheduledFor || Number.isNaN(scheduledFor.getTime())))
        ) {
            MakeHttpResponse(
                response,
                'Provide a type, title, safe HTML content, and a publish time.',
                true,
                null,
                400,
            );
            return;
        }
        if (!publishNow && scheduledFor! <= new Date()) {
            MakeHttpResponse(response, 'Scheduled display time must be in the future.', true, null, 400);
            return;
        }
        const [type, facility] = await Promise.all([
            dbConnection.execute(sql`select 1 from announcement_types where id = ${typeId} limit 1`),
            facilityId
                ? dbConnection.execute(
                      sql`select 1 from facilities where id = ${facilityId} and is_active = true limit 1`,
                  )
                : Promise.resolve({ rows: [true] }),
        ]);
        if (!type.rows[0] || !facility.rows[0]) {
            MakeHttpResponse(response, 'Choose a valid announcement type and active facility.', true, null, 400);
            return;
        }
        if (
            request.authenticatedUser!.role === 'admin' &&
            (!facilityId || !(await accessesFacility(request, facilityId)))
        ) {
            response
                .status(403)
                .json({ message: 'Administrators can publish only for their active managed facility.' });
            return;
        }
        const publishedAt = publishNow ? new Date() : scheduledFor!;
        const created = await dbConnection.execute(
            sql`insert into announcements (announcement_type_id, facility_id, created_by_user_id, title, html_content, published_at) values (${typeId}, ${facilityId ?? null}, ${request.authenticatedUser!.userId}, ${title}, ${htmlContent}, ${publishedAt}) returning id`,
        );
        MakeHttpResponse(response, 'Announcement saved.', false, created.rows[0], 201);
    }

    static async update(request: Request, response: Response): Promise<void> {
        const announcementId = positiveId(request.params.id);
        const body = request.body as Record<string, unknown>;
        const typeId = positiveId(body.announcementTypeId);
        const facilityId = positiveId(body.facilityId);
        const title = text(body.title, 160);
        const htmlContent = safeHtml(body.htmlContent);
        const scheduledFor = typeof body.scheduledFor === 'string' ? new Date(body.scheduledFor) : undefined;
        const publishNow = body.publishNow === true;
        if (
            !announcementId ||
            !typeId ||
            !title ||
            !htmlContent ||
            (!publishNow && (!scheduledFor || Number.isNaN(scheduledFor.getTime())))
        ) {
            MakeHttpResponse(
                response,
                'Provide a type, title, safe HTML content, and a publish time.',
                true,
                null,
                400,
            );
            return;
        }
        if (!publishNow && scheduledFor! <= new Date()) {
            MakeHttpResponse(response, 'Scheduled display time must be in the future.', true, null, 400);
            return;
        }
        const [type, facility] = await Promise.all([
            dbConnection.execute(sql`select 1 from announcement_types where id = ${typeId} limit 1`),
            facilityId
                ? dbConnection.execute(
                      sql`select 1 from facilities where id = ${facilityId} and is_active = true limit 1`,
                  )
                : Promise.resolve({ rows: [true] }),
        ]);
        if (!type.rows[0] || !facility.rows[0]) {
            MakeHttpResponse(response, 'Choose a valid announcement type and active facility.', true, null, 400);
            return;
        }
        if (
            request.authenticatedUser!.role === 'admin' &&
            (!facilityId || !(await accessesFacility(request, facilityId)))
        ) {
            response
                .status(403)
                .json({ message: 'Administrators can edit only announcements for a facility they manage.' });
            return;
        }
        const publishedAt = publishNow ? new Date() : scheduledFor!;
        const updated = await dbConnection.execute(
            sql`update announcements set announcement_type_id = ${typeId}, facility_id = ${facilityId ?? null}, title = ${title}, html_content = ${htmlContent}, published_at = ${publishedAt}, updated_at = now() where id = ${announcementId} and deleted_at is null and published_at > now() ${request.authenticatedUser!.role === 'admin' ? sql`and facility_id = ${facilityId}` : sql``} returning id`,
        );
        if (!updated.rows[0]) {
            response.status(409).json({ message: 'Published announcements cannot be edited.' });
            return;
        }
        MakeHttpResponse(response, 'Announcement updated.', false, updated.rows[0], 200);
    }

    static async remove(request: Request, response: Response): Promise<void> {
        const announcementId = positiveId(request.params.id);
        const facilityId = positiveId(request.query.facilityId);
        if (
            !announcementId ||
            (request.authenticatedUser!.role === 'admin' &&
                (!facilityId || !(await accessesFacility(request, facilityId))))
        ) {
            response.status(403).json({ message: 'You do not manage this announcement.' });
            return;
        }
        const deleted = await dbConnection.execute(
            sql`update announcements set deleted_at = now(), updated_at = now() where id = ${announcementId} and deleted_at is null and published_at > now() ${request.authenticatedUser!.role === 'admin' ? sql`and facility_id = ${facilityId}` : sql``} returning id`,
        );
        if (!deleted.rows[0]) {
            response.status(409).json({ message: 'Published announcements cannot be deleted.' });
            return;
        }
        MakeHttpResponse(response, 'Announcement deleted.', false, null, 200);
    }
}
