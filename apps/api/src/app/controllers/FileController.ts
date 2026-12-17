import ReferralModel, { ReferralError } from '../models/ReferralModel.ts';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import type { Request, Response } from 'express';
import { formidable } from 'formidable';
import { sql } from 'drizzle-orm';
import { MakeHttpResponse } from '@medqueue/utils';
import { dbConnection } from '../../database/database.ts';
import { managedUploadDirectory, managedUploadsRoot, transferUpload } from '../services/FileStorage.ts';
import { readUploadPolicy, writeUploadPolicy, type UploadPolicy } from '../services/UploadPolicy.ts';
import { createNotification } from '../services/NotificationService.ts';

const safeExtensions: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.tif': 'image/tiff',
    '.tiff': 'image/tiff',
    '.txt': 'text/plain',
    '.csv': 'text/csv',
    '.tsv': 'text/tab-separated-values',
    '.json': 'application/json',
    '.jsonp': 'application/javascript',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.rtf': 'application/rtf',
    '.odt': 'application/vnd.oasis.opendocument.text',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.odp': 'application/vnd.oasis.opendocument.presentation',
    '.dcm': 'application/dicom',
    '.xml': 'application/xml',
    '.hl7': 'application/hl7-v2',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
};
const binary = (buffer: Buffer, signature: number[]) => signature.every((item, index) => buffer[index] === item);
function detectedMime(buffer: Buffer, extension: string): string | undefined {
    if (binary(buffer, [0xff, 0xd8, 0xff])) return 'image/jpeg';
    if (binary(buffer, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
    if (buffer.subarray(0, 6).toString() === 'GIF87a' || buffer.subarray(0, 6).toString() === 'GIF89a')
        return 'image/gif';
    if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP')
        return 'image/webp';
    if (
        (binary(buffer, [0x49, 0x49, 0x2a, 0x00]) || binary(buffer, [0x4d, 0x4d, 0x00, 0x2a])) &&
        ['.tif', '.tiff'].includes(extension)
    )
        return safeExtensions[extension];
    if (extension === '.pdf' && buffer.subarray(0, 5).toString() === '%PDF-') return safeExtensions[extension];
    if (extension === '.rtf' && buffer.subarray(0, 5).toString() === '{\\rtf') return safeExtensions[extension];
    if (
        buffer.subarray(0, 4).toString() === 'PK\x03\x04' &&
        ['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp'].includes(extension)
    )
        return safeExtensions[extension];
    if (binary(buffer, [0xd0, 0xcf, 0x11, 0xe0]) && ['.doc', '.xls', '.ppt'].includes(extension))
        return safeExtensions[extension];
    if (extension === '.dcm' && buffer.subarray(128, 132).toString() === 'DICM') return safeExtensions[extension];
    if (extension === '.xml' && /^\s*(?:<\?xml\b|<[^>]+>)/.test(buffer.toString('utf8')))
        return safeExtensions[extension];
    if (extension === '.hl7' && /^MSH\|/.test(buffer.toString('utf8'))) return safeExtensions[extension];
    if (
        extension === '.txt' ||
        extension === '.csv' ||
        extension === '.tsv' ||
        extension === '.json' ||
        extension === '.jsonp'
    )
        return safeExtensions[extension];
    if (extension === '.mp4' && buffer.subarray(4, 8).toString() === 'ftyp') return safeExtensions[extension];
    if (extension === '.webm' && binary(buffer, [0x1a, 0x45, 0xdf, 0xa3])) return safeExtensions[extension];
    if (
        extension === '.mp3' &&
        (binary(buffer, [0x49, 0x44, 0x33]) || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0))
    )
        return safeExtensions[extension];
    if (
        extension === '.wav' &&
        buffer.subarray(0, 4).toString() === 'RIFF' &&
        buffer.subarray(8, 12).toString() === 'WAVE'
    )
        return safeExtensions[extension];
    if (extension === '.ogg' && buffer.subarray(0, 4).toString() === 'OggS') return safeExtensions[extension];
    return undefined;
}
const allowed = (policy: UploadPolicy, mime: string) => Object.values(policy.allowed).flat().includes(mime);
const unsafeInline = new Set([
    'application/javascript',
    'application/json',
    'text/csv',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const id = (value: unknown) => (typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value) ? value : undefined);

const canUseFacilityRecipients = async (request: Request, facilityId: number): Promise<boolean> => {
    const user = request.authenticatedUser!;
    if (user.role === 'root') return true;
    if (user.role === 'doctor') {
        return !!(
            await dbConnection.execute(
                sql`select 1 from doctor_facilities df join doctors d on d.id = df.doctor_id where d.user_id=${user.userId} and df.facility_id=${facilityId} and df.is_active=true limit 1`,
            )
        ).rows[0];
    }
    return !!(
        await dbConnection.execute(
            sql`select 1 from staff_facilities where user_id=${user.userId} and facility_id=${facilityId} and is_active=true limit 1`,
        )
    ).rows[0];
};

const isEligibleFacilityRecipient = (userId: number, facilityId: number) => sql`
    (
        exists (
            select 1
            from appointments a
            join user_roles ur on ur.user_id = a.patient_user_id and ur.deleted_at is null
            join roles r on r.id = ur.role_id and r.code = 'patient'
            where a.patient_user_id = ${userId} and a.facility_id = ${facilityId} and a.deleted_at is null
        )
        or exists (
            select 1
            from staff_facilities sf
            join user_roles ur on ur.user_id = sf.user_id and ur.deleted_at is null
            join roles r on r.id = ur.role_id and r.code in ('admin', 'nurse', 'staff')
            where sf.user_id = ${userId} and sf.facility_id = ${facilityId} and sf.is_active = true
        )
        or exists (
            select 1
            from doctors d
            join doctor_facilities df on df.doctor_id = d.id and df.is_active = true
            join user_roles ur on ur.user_id = d.user_id and ur.deleted_at is null
            join roles r on r.id = ur.role_id and r.code = 'doctor'
            where d.user_id = ${userId} and df.facility_id = ${facilityId}
        )
    )
`;

/** File ownership, policy, and delivery controller. Logical storage keys never come from clients. */
export default class FileController {
    static async list(request: Request, response: Response): Promise<void> {
        const page = Math.max(1, Number(request.query.page) || 1);
        const root = request.authenticatedUser!.role === 'root';
        const deleted = root && request.query.deleted === 'true';
        const shared = root && !deleted && request.query.shared === 'true';
        const patient = request.authenticatedUser!.role === 'patient';
        const operationalShared = !root && !patient && request.query.shared === 'true';
        const result = await dbConnection.execute(
            root
                ? sql`select id,original_filename as "originalFilename",mime_type as "mimeType",size_bytes as "sizeBytes",access_type as "accessType",uploaded_by_user_id as "uploadedByUserId",uploaded_at as "uploadedAt",deleted_at as "deletedAt",count(*) over()::int as "totalCount" from uploaded_files where ${deleted ? sql`deleted_at is not null` : sql`deleted_at is null`} ${shared ? sql`and exists (select 1 from file_download_permissions p where p.file_id=uploaded_files.id)` : sql``} order by ${deleted ? sql`deleted_at desc` : sql`uploaded_at desc`} limit 50 offset ${(page - 1) * 50}`
                : patient
                  ? sql`select f.id,f.original_filename as "originalFilename",f.mime_type as "mimeType",f.size_bytes as "sizeBytes",f.access_type as "accessType",f.uploaded_at as "uploadedAt",count(*) over()::int as "totalCount" from uploaded_files f join file_download_permissions p on p.file_id=f.id where f.deleted_at is null and p.user_id=${request.authenticatedUser!.userId} order by f.uploaded_at desc limit 50 offset ${(page - 1) * 50}`
                  : operationalShared
                    ? sql`select f.id,f.original_filename as "originalFilename",f.mime_type as "mimeType",f.size_bytes as "sizeBytes",f.access_type as "accessType",f.uploaded_at as "uploadedAt",(f.uploaded_by_user_id=${request.authenticatedUser!.userId}) as "isOwner",case when f.uploaded_by_user_id=${request.authenticatedUser!.userId} then 'shared-by-you' else 'shared-with-you' end as "sharedDirection",count(*) over()::int as "totalCount" from uploaded_files f where f.deleted_at is null and (f.uploaded_by_user_id=${request.authenticatedUser!.userId} and exists (select 1 from file_download_permissions p where p.file_id=f.id) or exists (select 1 from file_download_permissions p where p.file_id=f.id and p.user_id=${request.authenticatedUser!.userId})) order by f.uploaded_at desc limit 50 offset ${(page - 1) * 50}`
                    : sql`select f.id,f.original_filename as "originalFilename",f.mime_type as "mimeType",f.size_bytes as "sizeBytes",f.access_type as "accessType",f.uploaded_at as "uploadedAt",true as "isOwner",count(*) over()::int as "totalCount" from uploaded_files f where f.deleted_at is null and f.uploaded_by_user_id=${request.authenticatedUser!.userId} order by f.uploaded_at desc limit 50 offset ${(page - 1) * 50}`,
        );
        MakeHttpResponse(response, 'Files retrieved.', false, result.rows, 200);
    }
    static async upload(request: Request, response: Response): Promise<void> {
        const { policy } = await readUploadPolicy();
        const form = formidable({
            maxFileSize: policy.maxBytes,
            maxFiles: 1,
            filter: ({ mimetype }) => Boolean(mimetype),
        });
        let parsed;
        let storedPath: string | undefined;
        let persisted = false;
        try {
            parsed = await form.parse(request);
        } catch {
            MakeHttpResponse(response, 'Upload exceeds the permitted size or is malformed.', true, null, 400);
            return;
        }
        const file = Object.values(parsed[1]).flat()[0];
        if (!file) {
            MakeHttpResponse(response, 'Select one file to upload.', true, null, 400);
            return;
        }
        try {
            const templateAsset = parsed[0].templateAsset?.[0] === 'true';
            if (templateAsset && !['root', 'admin'].includes(request.authenticatedUser!.role)) {
                MakeHttpResponse(response, 'You are not allowed to upload template assets.', true, null, 403);
                return;
            }
            const original = basename(file.originalFilename || 'upload');
            const extension = extname(original).toLowerCase();
            const expected = safeExtensions[extension];
            const bytes = await readFile(file.filepath);
            const mime = expected && detectedMime(bytes, extension);
            if (templateAsset && !mime?.startsWith('image/')) {
                MakeHttpResponse(response, 'Template assets must be image files.', true, null, 400);
                return;
            }
            if (!expected || !mime || mime !== expected || !allowed(policy, mime)) {
                MakeHttpResponse(
                    response,
                    'This file type is not permitted or its content does not match its extension.',
                    true,
                    null,
                    400,
                );
                return;
            }
            if (
                ['.docx', '.xlsx', '.pptx'].includes(extension) &&
                (!bytes.includes(Buffer.from('[Content_Types].xml')) ||
                    !bytes.includes(
                        Buffer.from({ '.docx': 'word/', '.xlsx': 'xl/', '.pptx': 'ppt/' }[extension] ?? ''),
                    ))
            ) {
                MakeHttpResponse(response, 'The Office document package is invalid.', true, null, 400);
                return;
            }
            if (
                ['.odt', '.ods', '.odp'].includes(extension) &&
                (!bytes.includes(Buffer.from('mimetypeapplication/vnd.oasis.opendocument')) ||
                    !bytes.includes(Buffer.from('content.xml')))
            ) {
                MakeHttpResponse(response, 'The OpenDocument package is invalid.', true, null, 400);
                return;
            }
            if (['.json', '.jsonp'].includes(extension)) {
                try {
                    JSON.parse(
                        extension === '.jsonp'
                            ? bytes.toString().replace(/^[\w$.]+\((.*)\);?$/s, '$1')
                            : bytes.toString(),
                    );
                } catch {
                    MakeHttpResponse(response, 'The data file is invalid.', true, null, 400);
                    return;
                }
            }
            const count = await dbConnection.execute(
                sql`select count(*)::int as count from uploaded_files where uploaded_by_user_id=${request.authenticatedUser!.userId} and deleted_at is null`,
            );
            if (Number((count.rows[0] as { count: number }).count) >= policy.maxActiveFiles) {
                MakeHttpResponse(response, 'Your active file limit has been reached.', true, null, 409);
                return;
            }
            const fileId = randomUUID(),
                name = `${fileId}${extension}`,
                access = parsed[0].accessType?.[0] === 'public' ? 'public' : 'private',
                bucket = templateAsset ? 'templates' : 'files',
                directory = managedUploadDirectory(bucket),
                storageKey = join(bucket, name);
            await mkdir(directory, { recursive: true });
            storedPath = join(directory, name);
            await transferUpload(file.filepath, storedPath);
            await dbConnection.execute(
                sql`insert into uploaded_files (id,storage_key,original_filename,generated_filename,mime_type,extension,size_bytes,checksum,uploaded_by_user_id,access_type) values (${fileId},${storageKey},${original},${name},${mime},${extension},${bytes.length},${createHash('sha256').update(bytes).digest('hex')},${request.authenticatedUser!.userId},${access})`,
            );
            persisted = true;
            MakeHttpResponse(
                response,
                'File uploaded.',
                false,
                { id: fileId, originalFilename: original, accessType: access },
                201,
            );
        } finally {
            await rm(file.filepath, { force: true }).catch(() => undefined);
            if (storedPath && !persisted) await rm(storedPath, { force: true }).catch(() => undefined);
        }
    }
    static async updateAccess(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id),
            access = request.body?.accessType;
        if (!fileId || !['public', 'private'].includes(access)) {
            MakeHttpResponse(response, 'Provide a valid file access type.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`update uploaded_files set access_type=${access},updated_at=now() where id=${fileId} and uploaded_by_user_id=${request.authenticatedUser!.userId} and deleted_at is null returning id`,
        );
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'File was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'File access updated.', false, null, 200);
    }
    static async recipients(request: Request, response: Response): Promise<void> {
        const query = typeof request.query.query === 'string' ? request.query.query.trim().slice(0, 120) : '';
        const facilityId = Number(request.query.facilityId);
        const root = request.authenticatedUser!.role === 'root';
        if (
            !root &&
            (!Number.isSafeInteger(facilityId) ||
                facilityId < 1 ||
                !(await canUseFacilityRecipients(request, facilityId)))
        ) {
            response.status(403).json({ message: 'You do not have access to this facility.' });
            return;
        }
        const pattern = `%${query.toLowerCase()}%`;
        const result = await dbConnection.execute(
            root
                ? sql`select u.id,u.display_name as "displayName",u.email_address as email from users u where u.deleted_at is null and u.is_active=true and u.id<>${request.authenticatedUser!.userId} and (${query}='' or lower(concat_ws(' ',u.display_name,u.email_address)) like ${pattern}) order by u.display_name,u.email_address limit 25`
                : sql`
                    with candidates as (
                        select u.id, u.display_name as "displayName", u.email_address as email, 'Patient' as role
                        from users u
                        join appointments a on a.patient_user_id = u.id and a.facility_id = ${facilityId} and a.deleted_at is null
                        join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
                        join roles r on r.id = ur.role_id and r.code = 'patient'
                        where u.deleted_at is null and u.is_active = true and u.id <> ${request.authenticatedUser!.userId}
                        union all
                        select u.id, u.display_name, u.email_address, case r.code when 'admin' then 'Administrator' else initcap(r.code) end
                        from users u
                        join staff_facilities sf on sf.user_id = u.id and sf.facility_id = ${facilityId} and sf.is_active = true
                        join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
                        join roles r on r.id = ur.role_id and r.code in ('admin', 'nurse', 'staff')
                        where u.deleted_at is null and u.is_active = true and u.id <> ${request.authenticatedUser!.userId}
                        union all
                        select u.id, u.display_name, u.email_address, 'Doctor'
                        from users u
                        join doctors d on d.user_id = u.id
                        join doctor_facilities df on df.doctor_id = d.id and df.facility_id = ${facilityId} and df.is_active = true
                        join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
                        join roles r on r.id = ur.role_id and r.code = 'doctor'
                        where u.deleted_at is null and u.is_active = true and u.id <> ${request.authenticatedUser!.userId}
                    ), recipients as (
                        select id, "displayName", email, string_agg(distinct role, ', ' order by role) as role
                        from candidates
                        group by id, "displayName", email
                    )
                    select *
                    from recipients
                    where ${query} = '' or lower(concat_ws(' ', "displayName", email, role)) like ${pattern}
                    order by "displayName", email
                    limit 25
                `,
        );
        MakeHttpResponse(response, 'Share recipients retrieved.', false, result.rows, 200);
    }
    static async permissions(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id);
        if (!fileId) {
            MakeHttpResponse(response, 'File was not found.', true, null, 404);
            return;
        }
        const result = await dbConnection.execute(
            sql`select p.user_id as "userId",u.display_name as "displayName",u.email_address as email,p.created_at as "createdAt" from file_download_permissions p join uploaded_files f on f.id=p.file_id join users u on u.id=p.user_id where p.file_id=${fileId} and f.uploaded_by_user_id=${request.authenticatedUser!.userId} and f.deleted_at is null order by u.display_name,u.email_address`,
        );
        MakeHttpResponse(response, 'Download permissions retrieved.', false, result.rows, 200);
    }
    static async grantPermission(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id);
        const userId = Number(request.body?.userId);
        const facilityId = Number(request.body?.facilityId);
        const root = request.authenticatedUser!.role === 'root';
        if (!fileId || !Number.isSafeInteger(userId) || userId < 1 || userId === request.authenticatedUser!.userId) {
            MakeHttpResponse(response, 'Provide a valid user to share with.', true, null, 400);
            return;
        }
        if (
            !root &&
            (!Number.isSafeInteger(facilityId) ||
                facilityId < 1 ||
                !(await canUseFacilityRecipients(request, facilityId)))
        ) {
            response.status(403).json({ message: 'You do not have access to this facility.' });
            return;
        }
        const recipientEligibility = root ? sql`true` : isEligibleFacilityRecipient(userId, facilityId);
        const result = await dbConnection.transaction(async (tx) => {
            const inserted = await tx.execute(
                sql`insert into file_download_permissions (file_id,user_id,granted_by_user_id) select ${fileId},${userId},${request.authenticatedUser!.userId} where exists (select 1 from uploaded_files where id=${fileId} and deleted_at is null and (${root} or uploaded_by_user_id=${request.authenticatedUser!.userId})) and exists (select 1 from users u where u.id=${userId} and u.is_active=true and u.deleted_at is null and (${recipientEligibility})) on conflict (file_id,user_id) do nothing returning user_id`,
            );
            if (inserted.rows[0]) {
                await createNotification(
                    {
                        scope: root ? 'root' : 'facility',
                        ...(root ? {} : { facilityId }),
                        actorUserId: request.authenticatedUser!.userId,
                        recipientUserId: userId,
                        type: 'file.access-changed',
                        title: 'A file was shared with you',
                        body: 'Your file access was updated.',
                        resourceType: 'file',
                        resourceId: fileId,
                        invalidates: ['admin.files', 'root.files', 'patient.files'],
                    },
                    tx,
                );
            }
            return inserted;
        });
        if (!result.rows[0]) {
            const existingPermission = await dbConnection.execute(
                sql`select 1 from file_download_permissions p join uploaded_files f on f.id=p.file_id where p.file_id=${fileId} and p.user_id=${userId} and f.deleted_at is null and (${root} or f.uploaded_by_user_id=${request.authenticatedUser!.userId})`,
            );
            if (existingPermission.rows[0]) {
                MakeHttpResponse(response, 'Download permission already granted.', false, null, 200);
                return;
            }
            const owner = await dbConnection.execute(
                sql`select 1 from uploaded_files where id=${fileId} and deleted_at is null and (${root} or uploaded_by_user_id=${request.authenticatedUser!.userId})`,
            );
            MakeHttpResponse(
                response,
                owner.rows[0] ? 'That user cannot receive this download permission.' : 'File was not found.',
                true,
                null,
                owner.rows[0] ? 400 : 404,
            );
            return;
        }
        MakeHttpResponse(response, 'Download permission granted.', false, null, 201);
    }
    static async revokePermission(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id);
        const userId = Number(request.params.userId);
        if (!fileId || !Number.isSafeInteger(userId) || userId < 1) {
            MakeHttpResponse(response, 'Download permission was not found.', true, null, 404);
            return;
        }
        const result = await dbConnection.transaction(async (tx) => {
            const removed = await tx.execute(
                sql`delete from file_download_permissions p using uploaded_files f where p.file_id=${fileId} and p.user_id=${userId} and f.id=p.file_id and (f.uploaded_by_user_id=${request.authenticatedUser!.userId} or ${request.authenticatedUser!.role === 'root'}) and f.deleted_at is null returning p.user_id`,
            );
            if (removed.rows[0]) {
                await createNotification(
                    {
                        scope: 'facility',
                        actorUserId: request.authenticatedUser!.userId,
                        recipientUserId: userId,
                        type: 'file.access-changed',
                        title: 'A shared file was removed',
                        body: 'Your file access was removed.',
                        resourceType: 'file',
                        resourceId: fileId,
                        invalidates: ['admin.files', 'root.files', 'patient.files'],
                    },
                    tx,
                );
            }
            return removed;
        });
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'Download permission was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'Download permission revoked.', false, null, 200);
    }
    /** Delivers a managed document only after checking referral participant access. */
    static async referralDownload(request: Request, response: Response): Promise<void> {
        const referralId = String(request.params.referralId);
        const fileId = String(request.params.id);
        if (
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(referralId) ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId)
        ) {
            response.status(404).json({ message: 'Document was not found.' });
            return;
        }
        try {
            await ReferralModel.canDownload(request.authenticatedUser!, referralId, fileId);
        } catch (error) {
            if (error instanceof ReferralError) {
                response.status(error.status).json({ message: error.message });
                return;
            }
            throw error;
        }
        response.setHeader('Cache-Control', 'no-store');
        await FileController.deliver(request, response, false, false, false, true);
    }
    static async download(request: Request, response: Response): Promise<void> {
        await FileController.deliver(request, response, false);
    }
    static async downloadDeleted(request: Request, response: Response): Promise<void> {
        await FileController.deliver(request, response, false, false, true);
    }
    static async publicDownload(request: Request, response: Response): Promise<void> {
        // Managed files are never link-public: recipients must be authenticated and explicitly granted access.
        response.status(404).json({ message: 'File was not found.' });
    }
    static async publicTemplateAsset(request: Request, response: Response): Promise<void> {
        await FileController.deliver(request, response, true, true);
    }
    private static async deliver(
        request: Request,
        response: Response,
        publicOnly: boolean,
        templateAsset = false,
        deleted = false,
        referralAuthorized = false,
    ): Promise<void> {
        const fileId = id(request.params.id);
        if (!fileId) {
            MakeHttpResponse(response, 'File was not found.', true, null, 404);
            return;
        }
        const result = await dbConnection.execute(
            sql`select id,storage_key as "storageKey",original_filename as "originalFilename",mime_type as "mimeType",access_type as "accessType",uploaded_by_user_id as "ownerId" from uploaded_files where id=${fileId} and ${deleted ? sql`deleted_at is not null` : sql`deleted_at is null`} limit 1`,
        );
        const file = result.rows[0] as
            | { storageKey: string; originalFilename: string; mimeType: string; accessType: string; ownerId: number }
            | undefined;
        if (
            !file ||
            (publicOnly && !templateAsset && file.accessType !== 'public') ||
            (templateAsset && !file.storageKey.startsWith('templates/')) ||
            (!templateAsset && publicOnly && file.storageKey.startsWith('templates/')) ||
            (!publicOnly &&
                !referralAuthorized &&
                request.authenticatedUser!.role !== 'root' &&
                file.ownerId !== request.authenticatedUser!.userId &&
                !(
                    await dbConnection.execute(
                        sql`select 1 from file_download_permissions where file_id=${fileId} and user_id=${request.authenticatedUser!.userId} limit 1`,
                    )
                ).rows[0])
        ) {
            response.status(404).json({ message: 'File was not found.' });
            return;
        }
        const full = resolve(managedUploadsRoot, file.storageKey);
        if (!full.startsWith(`${managedUploadsRoot}\\`) && !full.startsWith(`${managedUploadsRoot}/`)) {
            response.status(404).json({ message: 'File was not found.' });
            return;
        }
        try {
            await stat(full);
            response.setHeader('Content-Type', file.mimeType);
            response.setHeader(
                'Content-Disposition',
                `${templateAsset && file.mimeType.startsWith('image/') ? 'inline' : 'attachment'}; filename="${file.originalFilename.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file.originalFilename)}`,
            );
            response.setHeader('X-Content-Type-Options', 'nosniff');
            // Public template images only; every other download keeps helmet's same-origin default.
            if (publicOnly && templateAsset && file.mimeType.startsWith('image/'))
                response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            response.setHeader('Cache-Control', publicOnly ? 'public, max-age=86400' : 'private, no-store');
            response.sendFile(full);
        } catch {
            response.status(404).json({ message: 'File content was not found.' });
        }
    }
    static async remove(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id);
        if (!fileId) {
            MakeHttpResponse(response, 'File was not found.', true, null, 404);
            return;
        }
        const root = request.authenticatedUser!.role === 'root';
        const result = await dbConnection.execute(
            root
                ? sql`update uploaded_files set deleted_at=now(),deleted_by_user_id=${request.authenticatedUser!.userId} where id=${fileId} and deleted_at is null returning id`
                : sql`update uploaded_files set deleted_at=now(),deleted_by_user_id=${request.authenticatedUser!.userId} where id=${fileId} and uploaded_by_user_id=${request.authenticatedUser!.userId} and deleted_at is null returning id`,
        );
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'File was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'File deleted.', false, null, 200);
    }
    static async bulkRemove(request: Request, response: Response): Promise<void> {
        const fileIds = Array.isArray(request.body?.ids)
            ? request.body.ids
                  .map((value: unknown) => id(value))
                  .filter((value: string | undefined): value is string => !!value)
            : [];
        const uniqueIds = [...new Set(fileIds)];
        if (uniqueIds.length === 0 || uniqueIds.length > 50) {
            MakeHttpResponse(response, 'Select between one and 50 files to delete.', true, null, 400);
            return;
        }
        const root = request.authenticatedUser!.role === 'root';
        const result = await dbConnection.execute(
            root
                ? sql`update uploaded_files set deleted_at=now(),deleted_by_user_id=${request.authenticatedUser!.userId} where id in (${sql.join(
                      uniqueIds.map((fileId) => sql`${fileId}`),
                      sql`, `,
                  )}) and deleted_at is null returning id`
                : sql`update uploaded_files set deleted_at=now(),deleted_by_user_id=${request.authenticatedUser!.userId} where id in (${sql.join(
                      uniqueIds.map((fileId) => sql`${fileId}`),
                      sql`, `,
                  )}) and uploaded_by_user_id=${request.authenticatedUser!.userId} and deleted_at is null returning id`,
        );
        MakeHttpResponse(
            response,
            `${result.rows.length} file${result.rows.length === 1 ? '' : 's'} deleted.`,
            false,
            { ids: result.rows.map((row) => row.id) },
            200,
        );
    }
    static async restore(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id);
        if (!fileId) {
            MakeHttpResponse(response, 'Deleted file was not found.', true, null, 404);
            return;
        }
        const result = await dbConnection.execute(
            sql`update uploaded_files set deleted_at=null,deleted_by_user_id=null,updated_at=now() where id=${fileId} and deleted_at is not null returning id`,
        );
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'Deleted file was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'File restored.', false, null, 200);
    }
    static async hardRemove(request: Request, response: Response): Promise<void> {
        const fileId = id(request.params.id);
        if (!fileId) {
            MakeHttpResponse(response, 'Deleted file was not found.', true, null, 404);
            return;
        }
        const found = await dbConnection.execute(
            sql`select storage_key as "storageKey" from uploaded_files where id=${fileId} and deleted_at is not null limit 1`,
        );
        const file = found.rows[0] as { storageKey: string } | undefined;
        if (!file) {
            MakeHttpResponse(response, 'Deleted file was not found.', true, null, 404);
            return;
        }
        const full = resolve(managedUploadsRoot, file.storageKey);
        if (!full.startsWith(`${managedUploadsRoot}\\`) && !full.startsWith(`${managedUploadsRoot}/`)) {
            MakeHttpResponse(response, 'Deleted file was not found.', true, null, 404);
            return;
        }
        await rm(full, { force: true });
        await dbConnection.execute(sql`delete from uploaded_files where id=${fileId} and deleted_at is not null`);
        MakeHttpResponse(response, 'File permanently deleted.', false, null, 200);
    }
    static async policy(request: Request, response: Response): Promise<void> {
        const config = await readUploadPolicy();
        MakeHttpResponse(response, 'Upload policy retrieved.', false, config, 200);
    }
    static async savePolicy(request: Request, response: Response): Promise<void> {
        try {
            await writeUploadPolicy(request.body as UploadPolicy);
            MakeHttpResponse(response, 'Upload policy saved.', false, null, 200);
        } catch (error) {
            MakeHttpResponse(
                response,
                error instanceof Error ? error.message : 'Upload policy could not be saved.',
                true,
                null,
                400,
            );
        }
    }
}
