import type { Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { MakeHttpResponse } from '@medqueue/utils';
import { dbConnection } from '../../database/database.ts';
import { sendTemplateSampleEmail } from '../services/EmailService.ts';
import { createNotification } from '../services/NotificationService.ts';
import { renderHtmlPdf } from '../services/HtmlPdf.ts';
import { safeTemplateHtml } from '../services/HtmlSanitizer.ts';
import {
    renderTemplate,
    templateContentHash,
    templatePlainText,
    validateTemplate,
    variableCatalog,
} from '../services/TemplateRenderer.ts';

const positiveId = (value: unknown): number | undefined => {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};
const textValue = (value: unknown, maximum = 100_000): string | undefined =>
    typeof value === 'string' && value.trim().length > 0 && value.length <= maximum ? value.trim() : undefined;
/** Template markup is rebuilt from an allowlist on every save, preview and sample (SEC-23); empty results are rejected. */
const cleanTemplateHtml = (value: unknown): string | undefined => {
    const html = textValue(value);
    return html ? safeTemplateHtml(html) : undefined;
};
async function canManage(request: Request, facilityId: number): Promise<boolean> {
    const user = request.authenticatedUser!;
    if (user.role === 'root') return true;
    if (user.role === 'doctor')
        return Boolean(
            (
                await dbConnection.execute(
                    sql`select 1 from doctor_facilities df join doctors d on d.id=df.doctor_id where d.user_id=${user.userId} and df.facility_id=${facilityId} and df.is_active=true limit 1`,
                )
            ).rows[0],
        );
    if (!['admin', 'staff'].includes(user.role)) return false;
    return Boolean(
        (
            await dbConnection.execute(
                sql`select 1 from staff_facilities where user_id=${user.userId} and facility_id=${facilityId} and is_active=true limit 1`,
            )
        ).rows[0],
    );
}
function fixture(contractKey: string): Record<string, unknown> {
    return {
        patient: { name: 'Alex Reyes' },
        member: { name: 'Alex Reyes' },
        recipient: { name: 'Alex Reyes' },
        facility: { name: 'MedQueue Clinic' },
        doctor: { name: 'Jordan Santos' },
        appointment: { referenceCode: 'MQ-123456', dateTime: 'September 27, 2026, 9:00 AM' },
        schedules: [{ date: 'September 28', time: '9:00 AM' }],
        appointments: [
            {
                line: 'Sample appointment row',
                appointmentDate: 'September 27, 2026',
                appointmentTime: '9:00 AM',
                patient: 'Alex Reyes',
                doctor: 'Jordan Santos',
                facility: 'MedQueue Clinic',
                status: 'confirmed',
                referenceCode: 'MQ-123456',
            },
        ],
        rows:
            contractKey === 'report_document'
                ? [
                      {
                          line: 'Sample report row',
                          appointments: 12,
                          completed: 8,
                          active: 4,
                          patients: 10,
                          appointmentDate: 'September 27, 2026',
                          appointmentTime: '9:00 AM',
                          patient: 'Alex Reyes',
                          doctor: 'Jordan Santos',
                          status: 'confirmed',
                          referenceCode: 'MQ-123456',
                          fullName: 'Alex Reyes',
                          email: 'alex@example.test',
                          visits: 3,
                          role: 'Doctor',
                          diagnosis: 'Sample diagnosis',
                          prescription: 'Sample prescription',
                          measure: 'Facilities',
                          value: 1,
                          date: 'September 27, 2026',
                          time: '9:00 AM',
                          facility: 'MedQueue Clinic',
                          reference: 'MQ-123456',
                          cityMunicipality: 'Quezon City',
                          name: 'Alex Reyes',
                          specialization: 'Family Medicine',
                          type: 'Clinic',
                          start: '9:00 AM',
                          end: '5:00 PM',
                          mostRecentVisit: 'September 27, 2026',
                          clinicalNote: 'Sample clinical note',
                      },
                  ]
                : [
                      {
                          line: 'Sample report row',
                          name: 'Alex Reyes',
                          patient: 'Alex Reyes',
                          email: 'alex@example.test',
                          cityMunicipality: 'Quezon City',
                          appointments: 3,
                          role: 'Doctor',
                          specialization: 'Family Medicine',
                          facility: 'MedQueue Clinic',
                          type: 'Clinic',
                          active: 'Active',
                          date: 'September 27, 2026',
                          start: '9:00 AM',
                          end: '5:00 PM',
                          doctor: 'Jordan Santos',
                      },
                  ],
        facilityTrends: [{ name: 'MedQueue Clinic', total: 1 }],
        title: 'Sample report',
        summary: 'Authorized report preview.',
        contractKey,
    };
}

/** Dedicated root and facility template endpoints; content is never rendered with production data during preview. */
export default class TemplateController {
    static async listFacility(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId || !(await canManage(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(
            sql`select d.slug,d.kind,d.name,d.description,d.data_contract_key as "dataContractKey",d.current_version as "definitionVersion",t.subject_template as subject,t.html_template as html,t.revision,t.updated_at as "updatedAt" from facility_templates t join template_definitions d on d.id=t.template_definition_id where t.facility_id=${facilityId} and d.is_active=true order by d.kind,d.name`,
        );
        MakeHttpResponse(response, 'Facility templates retrieved.', false, result.rows, 200);
    }
    static async getFacility(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const slug = typeof request.params.slug === 'string' ? request.params.slug : '';
        if (!facilityId || !(await canManage(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(
            sql`select d.slug,d.kind,d.name,d.description,d.data_contract_key as "dataContractKey",t.subject_template as subject,t.html_template as html,t.revision,t.source_definition_version as "sourceDefinitionVersion" from facility_templates t join template_definitions d on d.id=t.template_definition_id where t.facility_id=${facilityId} and d.slug=${slug} limit 1`,
        );
        const row = result.rows[0] as Record<string, unknown> | undefined;
        if (!row) {
            MakeHttpResponse(response, 'Template was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(
            response,
            'Facility template retrieved.',
            false,
            { ...row, variables: variableCatalog(String(row.dataContractKey), 'facility', String(row.slug)) },
            200,
        );
    }
    static async saveFacility(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const slug = typeof request.params.slug === 'string' ? request.params.slug : '';
        const html = cleanTemplateHtml(request.body?.html);
        const subject = request.body?.subject === null ? null : textValue(request.body?.subject, 500);
        if (
            !facilityId ||
            !html ||
            (request.body?.subject !== undefined && request.body?.subject !== null && !subject)
        ) {
            MakeHttpResponse(response, 'Provide valid template content.', true, null, 400);
            return;
        }
        if (!(await canManage(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const found = await dbConnection.execute(
            sql`select t.id,d.data_contract_key as "contractKey",t.subject_template as subject,t.html_template as html from facility_templates t join template_definitions d on d.id=t.template_definition_id where t.facility_id=${facilityId} and d.slug=${slug} limit 1`,
        );
        const row = found.rows[0] as
            { id: number; contractKey: string; subject: string | null; html: string } | undefined;
        if (!row) {
            MakeHttpResponse(response, 'Template was not found.', true, null, 404);
            return;
        }
        const error = validateTemplate(html, row.contractKey, 'facility', slug);
        if (error) {
            MakeHttpResponse(response, error, true, null, 400);
            return;
        }
        await dbConnection.transaction(async (tx) => {
            await tx.execute(
                sql`update facility_templates set subject_template=${subject ?? null},html_template=${html},revision=revision+1,updated_by_user_id=${request.authenticatedUser!.userId},updated_at=now() where id=${row.id}`,
            );
            await tx.execute(
                sql`insert into template_revisions (facility_template_id,action,before_hash,after_hash,actor_user_id) values (${row.id},'update',${templateContentHash(row.subject, row.html)},${templateContentHash(subject ?? null, html)},${request.authenticatedUser!.userId})`,
            );
        });
        await createNotification({
            scope: 'facility',
            facilityId,
            actorUserId: request.authenticatedUser!.userId,
            type: 'template.changed',
            title: 'A template was updated',
            body: 'A facility template changed.',
            resourceType: 'template',
            resourceId: String(slug),
            invalidates: ['admin.templates'],
        });
        MakeHttpResponse(response, 'Facility template saved.', false, { html }, 200);
    }
    static async resetFacility(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const slug = request.params.slug;
        if (!facilityId || !(await canManage(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(
            sql`update facility_templates t set subject_template=d.subject_template,html_template=d.default_html,source_definition_version=d.current_version,revision=t.revision+1,last_reset_at=now(),updated_by_user_id=${request.authenticatedUser!.userId},updated_at=now() from template_definitions d where t.template_definition_id=d.id and t.facility_id=${facilityId} and d.slug=${slug} returning t.id,d.current_version as "version"`,
        );
        const row = result.rows[0] as { id: number; version: number } | undefined;
        if (!row) {
            MakeHttpResponse(response, 'Template was not found.', true, null, 404);
            return;
        }
        await dbConnection.execute(
            sql`insert into template_revisions (facility_template_id,action,source_definition_version,actor_user_id) values (${row.id},'reset',${row.version},${request.authenticatedUser!.userId})`,
        );
        await createNotification({
            scope: 'facility',
            facilityId,
            actorUserId: request.authenticatedUser!.userId,
            type: 'template.changed',
            title: 'A template was updated',
            body: 'A facility template changed.',
            resourceType: 'template',
            resourceId: String(slug),
            invalidates: ['admin.templates'],
        });
        MakeHttpResponse(response, 'Template reset to the latest approved default.', false, null, 200);
    }
    static async previewFacility(request: Request, response: Response): Promise<void> {
        await TemplateController.preview(request, response, false);
    }
    static async sampleFacilityPdf(request: Request, response: Response): Promise<void> {
        await TemplateController.samplePdf(request, response, false);
    }
    static async sampleFacilityEmail(request: Request, response: Response): Promise<void> {
        await TemplateController.sampleEmail(request, response, false);
    }
    static async listRoot(_request: Request, response: Response): Promise<void> {
        const result = await dbConnection.execute(
            sql`select slug,scope,kind,name,description,subject_template as subject,default_html as html,data_contract_key as "dataContractKey",is_system as "isSystem",is_active as "isActive",current_version as version,updated_at as "updatedAt" from template_definitions where scope='global' order by kind,name`,
        );
        MakeHttpResponse(response, 'Global templates retrieved.', false, result.rows, 200);
    }
    static async getRoot(request: Request, response: Response): Promise<void> {
        const result = await dbConnection.execute(
            sql`select slug,scope,kind,name,description,subject_template as subject,default_html as html,data_contract_key as "dataContractKey",is_system as "isSystem",is_active as "isActive",current_version as version from template_definitions where scope='global' and slug=${request.params.slug} limit 1`,
        );
        const row = result.rows[0] as Record<string, unknown> | undefined;
        if (!row) {
            MakeHttpResponse(response, 'Template was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(
            response,
            'Global template retrieved.',
            false,
            { ...row, variables: variableCatalog(String(row.dataContractKey), 'root', String(row.slug)) },
            200,
        );
    }
    static async saveRoot(request: Request, response: Response): Promise<void> {
        const slug = typeof request.params.slug === 'string' ? request.params.slug : '';
        const html = cleanTemplateHtml(request.body?.html);
        const subject = request.body?.subject === null ? null : textValue(request.body?.subject, 500);
        if (!html || (request.body?.subject !== undefined && request.body?.subject !== null && !subject)) {
            MakeHttpResponse(response, 'Provide valid template content.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select id,data_contract_key as "contractKey",subject_template as subject,default_html as html from template_definitions where scope='global' and slug=${slug} limit 1`,
        );
        const row = result.rows[0] as
            { id: number; contractKey: string; subject: string | null; html: string } | undefined;
        if (!row) {
            MakeHttpResponse(response, 'Template was not found.', true, null, 404);
            return;
        }
        const error = validateTemplate(html, row.contractKey, 'root', slug);
        if (error) {
            MakeHttpResponse(response, error, true, null, 400);
            return;
        }
        await dbConnection.transaction(async (tx) => {
            await tx.execute(
                sql`update template_definitions set subject_template=${subject ?? null},default_html=${html},current_version=current_version+1,updated_at=now() where id=${row.id}`,
            );
            await tx.execute(
                sql`insert into template_revisions (template_definition_id,action,before_hash,after_hash,actor_user_id) values (${row.id},'update',${templateContentHash(row.subject, row.html)},${templateContentHash(subject ?? null, html)},${request.authenticatedUser!.userId})`,
            );
        });
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'template.changed',
            title: 'A global template was updated',
            body: 'A root template changed.',
            resourceType: 'template',
            resourceId: String(request.params.slug),
            invalidates: ['root.templates'],
        });
        MakeHttpResponse(response, 'Global template saved.', false, { html }, 200);
    }
    static async previewRoot(request: Request, response: Response): Promise<void> {
        await TemplateController.preview(request, response, true);
    }
    static async sampleRootPdf(request: Request, response: Response): Promise<void> {
        await TemplateController.samplePdf(request, response, true);
    }
    static async sampleRootEmail(request: Request, response: Response): Promise<void> {
        await TemplateController.sampleEmail(request, response, true);
    }
    private static async preview(request: Request, response: Response, global: boolean): Promise<void> {
        const html = cleanTemplateHtml(request.body?.html);
        const contractKey = textValue(request.body?.dataContractKey, 100);
        if (!html || !contractKey) {
            MakeHttpResponse(response, 'Provide template HTML and a data contract.', true, null, 400);
            return;
        }
        try {
            const rendered = renderTemplate(html, fixture(contractKey), contractKey, global ? 'root' : 'facility');
            MakeHttpResponse(
                response,
                'Template preview rendered.',
                false,
                { html: rendered, plainText: templatePlainText(rendered) },
                200,
            );
        } catch (error) {
            MakeHttpResponse(
                response,
                error instanceof Error ? error.message : 'Template preview failed.',
                true,
                null,
                400,
            );
        }
    }
    /** Returns the authorized stored contract while allowing a template author to sample unsaved editor content. */
    private static async sampleTemplate(
        request: Request,
        response: Response,
        global: boolean,
        kind: 'email' | 'report',
    ): Promise<{ contractKey: string; html: string; subject: string | null } | undefined> {
        const facilityId = positiveId(request.query.facilityId);
        if (!global && (!facilityId || !(await canManage(request, facilityId)))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return undefined;
        }
        const result = await dbConnection.execute(
            global
                ? sql`select data_contract_key as "contractKey",default_html as html,subject_template as subject from template_definitions where scope='global' and slug=${request.params.slug} and kind=${kind} and is_active=true limit 1`
                : sql`select d.data_contract_key as "contractKey",t.html_template as html,t.subject_template as subject from facility_templates t join template_definitions d on d.id=t.template_definition_id where t.facility_id=${facilityId!} and d.slug=${request.params.slug} and d.kind=${kind} and d.is_active=true limit 1`,
        );
        const stored = result.rows[0] as { contractKey: string; html: string; subject: string | null } | undefined;
        if (!stored) {
            MakeHttpResponse(response, 'Template was not found.', true, null, 404);
            return undefined;
        }
        const html = request.body?.html === undefined ? stored.html : cleanTemplateHtml(request.body.html);
        if (!html) {
            MakeHttpResponse(response, 'Provide valid template content.', true, null, 400);
            return undefined;
        }
        const error = validateTemplate(html, stored.contractKey, global ? 'root' : 'facility');
        if (error) {
            MakeHttpResponse(response, error, true, null, 400);
            return undefined;
        }
        const suppliedSubject = request.body?.subject;
        const subject =
            suppliedSubject === undefined
                ? stored.subject
                : suppliedSubject === null
                  ? null
                  : textValue(suppliedSubject, 500);
        if (subject === undefined) {
            MakeHttpResponse(response, 'Provide a valid email subject.', true, null, 400);
            return undefined;
        }
        return { contractKey: stored.contractKey, html, subject };
    }
    /** Downloads a private PDF generated from fixture data only; production records are never sampled. */
    private static async samplePdf(request: Request, response: Response, global: boolean): Promise<void> {
        const template = await TemplateController.sampleTemplate(request, response, global, 'report');
        if (!template) return;
        try {
            const pdf = await renderHtmlPdf(
                renderTemplate(
                    template.html,
                    fixture(template.contractKey),
                    template.contractKey,
                    global ? 'root' : 'facility',
                ),
            );
            response.setHeader('Content-Type', 'application/pdf');
            response.setHeader('Content-Disposition', `attachment; filename="${request.params.slug}-sample.pdf"`);
            response.setHeader('Cache-Control', 'no-store, private');
            response.status(200).send(pdf);
        } catch {
            MakeHttpResponse(
                response,
                'The sample PDF could not be generated. Please try again shortly.',
                true,
                null,
                503,
            );
        }
    }
    /** Sends a fixture-only email to the signed-in author rather than an arbitrary recipient. */
    private static async sampleEmail(request: Request, response: Response, global: boolean): Promise<void> {
        const template = await TemplateController.sampleTemplate(request, response, global, 'email');
        if (!template) return;
        try {
            const context = fixture(template.contractKey);
            const html = renderTemplate(template.html, context, template.contractKey, global ? 'root' : 'facility');
            const subject = template.subject
                ? renderTemplate(template.subject, context, template.contractKey, global ? 'root' : 'facility')
                : 'MedQueue Flow sample';
            if (!(await sendTemplateSampleEmail(request.authenticatedUser!.email, subject, html))) {
                MakeHttpResponse(
                    response,
                    'Sample email delivery is unavailable. Configure RESEND_API_KEY and EMAIL_FROM to enable it.',
                    true,
                    null,
                    503,
                );
                return;
            }
            MakeHttpResponse(response, `Sample email sent to ${request.authenticatedUser!.email}.`, false, null, 200);
        } catch (error) {
            MakeHttpResponse(
                response,
                error instanceof Error ? error.message : 'Sample email delivery failed.',
                true,
                null,
                503,
            );
        }
    }
}
