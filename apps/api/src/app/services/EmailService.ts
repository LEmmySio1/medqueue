import { dbConnection } from '../../database/database.ts';
import { sql } from 'drizzle-orm';
import { renderTemplate, templatePlainText } from './TemplateRenderer.ts';

export type AppointmentEmailDetails = {
    patientName: string;
    facilityName: string;
    doctorName: string;
    appointmentDate: string;
    appointmentTime: string | null;
    status: string;
    referenceCode: string;
};

type EmailTemplateScope = { kind: 'facility'; facilityId: number } | { kind: 'root' };

type RenderedEmail = { subject: string; html: string; text: string };

const transactionalEmailIsConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function renderedEmail(
    slug: string,
    context: Record<string, unknown>,
    templateScope: EmailTemplateScope,
): Promise<RenderedEmail> {
    const row = (
        await dbConnection.execute(
            templateScope.kind === 'facility'
                ? sql`select coalesce(t.subject_template,d.subject_template) as subject,coalesce(t.html_template,d.default_html) as html,d.data_contract_key as "contractKey" from facility_templates t join template_definitions d on d.id=t.template_definition_id where t.facility_id=${templateScope.facilityId} and d.slug=${slug} and d.scope='facility' and d.kind='email' and d.is_active=true limit 1`
                : sql`select subject_template as subject,default_html as html,data_contract_key as "contractKey" from template_definitions where slug=${slug} and scope='global' and kind='email' and is_active=true limit 1`,
        )
    ).rows[0] as { subject: string | null; html: string; contractKey: string } | undefined;
    if (!row) throw new Error('The required email template is unavailable.');

    const scope = templateScope.kind === 'facility' ? 'facility' : 'root';
    const html = renderTemplate(row.html, context, row.contractKey, scope);
    return {
        subject: row.subject ? renderTemplate(row.subject, context, row.contractKey, scope) : 'MedQueue Flow',
        html,
        text: templatePlainText(html),
    };
}

/** Delivers already-rendered template content when the transactional provider is configured. */
async function sendRenderedEmail(email: string, rendered: RenderedEmail, replyTo?: string): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) return false;

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from,
                to: [email],
                subject: rendered.subject,
                html: rendered.html,
                text: rendered.text,
                ...(replyTo ? { reply_to: replyTo } : {}),
            }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** Sends transactional mail through Resend when the deployment has configured it. */
export async function sendRegistrationWelcomeEmail(email: string, name: string): Promise<void> {
    if (!transactionalEmailIsConfigured()) return;
    const rendered = await renderedEmail('welcome-patient', { patient: { name } }, { kind: 'root' });
    await sendRenderedEmail(email, rendered);
}

/** Welcomes a member using the independent template assigned to their active facility. */
export async function sendFacilityMemberWelcomeEmail(email: string, name: string, facilityId: number): Promise<void> {
    if (!transactionalEmailIsConfigured()) return;
    const rendered = await renderedEmail('welcome-member', { member: { name } }, { kind: 'facility', facilityId });
    await sendRenderedEmail(email, rendered);
}

/** Welcomes a newly registered facility using the root-managed template. */
export async function sendFacilityWelcomeEmail(email: string, name: string): Promise<void> {
    if (!transactionalEmailIsConfigured()) return;
    const rendered = await renderedEmail('welcome-facility', { facility: { name } }, { kind: 'root' });
    await sendRenderedEmail(email, rendered);
}

/** Sends a newly created schedule to its assigned doctor from the facility's approved template. */
export async function sendFacilityScheduleEmail(
    email: string,
    facilityId: number,
    schedule: { date: string; time: string },
): Promise<void> {
    if (!transactionalEmailIsConfigured()) return;
    const rendered = await renderedEmail('work-schedules', { schedules: [schedule] }, { kind: 'facility', facilityId });
    await sendRenderedEmail(email, rendered);
}

/** Sends a requested appointment update and reports whether transactional email is configured. */
export async function sendAppointmentNotificationEmail(
    email: string,
    details: AppointmentEmailDetails,
    facilityId?: number,
): Promise<boolean> {
    if (!transactionalEmailIsConfigured()) return false;
    const rendered = await renderedEmail(
        facilityId ? 'appointment-reminder' : 'network-appointment-reminder',
        {
            patient: { name: details.patientName },
            facility: { name: details.facilityName },
            doctor: { name: details.doctorName },
            appointment: {
                referenceCode: details.referenceCode,
                dateTime: `${details.appointmentDate} ${details.appointmentTime ?? ''}`,
            },
        },
        facilityId ? { kind: 'facility', facilityId } : { kind: 'root' },
    );
    return sendRenderedEmail(email, rendered);
}

/** Delivers a fixture-only template proof to the authenticated template author's own address. */
export async function sendTemplateSampleEmail(email: string, subject: string, html: string): Promise<boolean> {
    return sendRenderedEmail(email, { subject, html, text: templatePlainText(html) });
}

/** Sends a root-authored operational email to a valid recipient address. */
export async function sendRootComposedEmail(email: string, subject: string, html: string): Promise<boolean> {
    return sendRenderedEmail(email, { subject, html, text: templatePlainText(html) });
}

/** Sends a public contact request to the configured support mailbox without exposing that address to the browser. */
export async function sendSupportContactEmail(
    replyTo: string,
    name: string,
    subject: string,
    message: string,
): Promise<boolean> {
    const supportEmail = process.env.SUPPORT_EMAIL?.trim();
    if (!supportEmail) return false;
    const escapeHtml = (value: string) =>
        value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const text = `New MedQueue Flow contact request\n\nFrom: ${name} <${replyTo}>\n\n${message}`;
    return sendRenderedEmail(
        supportEmail,
        {
            subject: `[MedQueue Flow] ${subject}`,
            html: `<p><strong>New MedQueue Flow contact request</strong></p><p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(replyTo)}&gt;</p><p><strong>Message:</strong></p><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
            text,
        },
        replyTo,
    );
}
