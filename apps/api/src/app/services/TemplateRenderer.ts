import { createHash } from 'node:crypto';

export type TemplateCatalogEntry = {
    path: string;
    label: string;
    description: string;
    valueType: 'text' | 'date' | 'number' | 'collection';
    required: boolean;
    loopable?: boolean;
    itemFields?: {
        path: string;
        label: string;
        description: string;
        valueType: 'text' | 'date' | 'number';
        required: boolean;
    }[];
    group?: 'Portal links';
    requiresConfirmation?: boolean;
};

type TemplateScope = 'facility' | 'root';

const portalLinks: TemplateCatalogEntry[] = [
    {
        path: 'portal.publicRegistrationUrl',
        label: 'Register link',
        description: 'Public registration.',
        valueType: 'text',
        required: true,
        group: 'Portal links',
    },
    {
        path: 'portal.loginUrl',
        label: 'Sign-in link',
        description: 'Account sign-in.',
        valueType: 'text',
        required: true,
        group: 'Portal links',
    },
    {
        path: 'portal.publicHomeUrl',
        label: 'Home link',
        description: 'Public home page.',
        valueType: 'text',
        required: true,
        group: 'Portal links',
    },
    {
        path: 'portal.adminPortalUrl',
        label: 'Admin link',
        description: 'Facility portal.',
        valueType: 'text',
        required: true,
        group: 'Portal links',
    },
    {
        path: 'portal.patientPortalUrl',
        label: 'Patient link',
        description: 'Patient portal.',
        valueType: 'text',
        required: true,
        group: 'Portal links',
    },
    {
        path: 'portal.rootPortalUrl',
        label: 'Root link',
        description: 'Root portal.',
        valueType: 'text',
        required: true,
        group: 'Portal links',
        requiresConfirmation: true,
    },
];

const contracts: Record<string, TemplateCatalogEntry[]> = {
    appointment_reminder: [
        {
            path: 'patient.name',
            label: 'Patient name',
            description: 'Recipient name.',
            valueType: 'text',
            required: true,
        },
        {
            path: 'facility.name',
            label: 'Facility name',
            description: 'Appointment facility.',
            valueType: 'text',
            required: true,
        },
        {
            path: 'doctor.name',
            label: 'Doctor name',
            description: 'Appointed doctor.',
            valueType: 'text',
            required: true,
        },
        {
            path: 'appointment.referenceCode',
            label: 'Reference code',
            description: 'Appointment reference.',
            valueType: 'text',
            required: true,
        },
        {
            path: 'appointment.dateTime',
            label: 'Date and time',
            description: 'Philippine appointment time.',
            valueType: 'date',
            required: true,
        },
    ],
    work_schedules: [
        {
            path: 'schedules',
            label: 'Schedules',
            description: 'Schedule rows.',
            valueType: 'collection',
            required: true,
            loopable: true,
            itemFields: [
                {
                    path: 'date',
                    label: 'Date',
                    description: 'Scheduled Philippine date.',
                    valueType: 'date',
                    required: true,
                },
                {
                    path: 'time',
                    label: 'Time',
                    description: 'Scheduled Philippine time.',
                    valueType: 'text',
                    required: true,
                },
            ],
        },
    ],
    welcome_member: [
        {
            path: 'member.name',
            label: 'Member name',
            description: 'New member name.',
            valueType: 'text',
            required: true,
        },
    ],
    welcome_patient: [
        {
            path: 'patient.name',
            label: 'Patient name',
            description: 'New patient name.',
            valueType: 'text',
            required: true,
        },
    ],
    welcome_facility: [
        {
            path: 'facility.name',
            label: 'Facility name',
            description: 'New facility name.',
            valueType: 'text',
            required: true,
        },
    ],
    newsletter: [
        {
            path: 'recipient.name',
            label: 'Recipient name',
            description: 'Newsletter recipient.',
            valueType: 'text',
            required: true,
        },
    ],
    medical_certificate: [
        {
            path: 'patient.name',
            label: 'Patient name',
            description: 'Selected patient.',
            valueType: 'text',
            required: true,
        },
    ],
    medical_record: [
        {
            path: 'patient.name',
            label: 'Patient name',
            description: 'Selected patient.',
            valueType: 'text',
            required: true,
        },
    ],
    appointment_record: [
        {
            path: 'appointment.referenceCode',
            label: 'Reference code',
            description: 'Selected appointment only.',
            valueType: 'text',
            required: true,
        },
    ],
    operational_appointments: [
        {
            path: 'appointments',
            label: 'Appointments',
            description: 'Authorized appointment rows.',
            valueType: 'collection',
            required: true,
            loopable: true,
            itemFields: [
                {
                    path: 'referenceCode',
                    label: 'Reference code',
                    description: 'Authorized appointment reference.',
                    valueType: 'text',
                    required: true,
                },
            ],
        },
    ],
    network_metrics: [
        {
            path: 'facilityTrends',
            label: 'Facility trends',
            description: 'Aggregate network trends.',
            valueType: 'collection',
            required: true,
            loopable: true,
            itemFields: [
                {
                    path: 'name',
                    label: 'Facility name',
                    description: 'Facility represented by this trend row.',
                    valueType: 'text',
                    required: true,
                },
                {
                    path: 'total',
                    label: 'Total',
                    description: 'Aggregate total for the facility.',
                    valueType: 'number',
                    required: true,
                },
            ],
        },
    ],
    network_directory: [
        {
            path: 'rows',
            label: 'Directory rows',
            description: 'Network directory rows.',
            valueType: 'collection',
            required: true,
            loopable: true,
            itemFields: [
                {
                    path: 'name',
                    label: 'Name',
                    description: 'Name supplied by the authorized directory row.',
                    valueType: 'text',
                    required: true,
                },
            ],
        },
    ],
    report_document: [
        {
            path: 'title',
            label: 'Report title',
            description: 'Authorized report title.',
            valueType: 'text',
            required: true,
        },
        {
            path: 'summary',
            label: 'Report summary',
            description: 'Authorized reporting scope and filters.',
            valueType: 'text',
            required: true,
        },
        {
            path: 'rows',
            label: 'Report rows',
            description: 'Authorized report content rows.',
            valueType: 'collection',
            required: true,
            loopable: true,
            itemFields: [
                {
                    path: 'line',
                    label: 'Report line',
                    description: 'One authorized report row.',
                    valueType: 'text',
                    required: true,
                },
            ],
        },
    ],
};

const reportRowFields = (
    paths: readonly [string, string, NonNullable<TemplateCatalogEntry['itemFields']>[number]['valueType']][],
) => [
    {
        path: 'line',
        label: 'Legacy report line',
        description: 'The existing one-line report value.',
        valueType: 'text' as const,
        required: true,
    },
    ...paths.map(([path, label, valueType]) => ({
        path,
        label,
        description: `Authorized ${label.toLowerCase()} for this report row.`,
        valueType,
        required: true,
    })),
];

const reportFieldsByTemplate: Record<string, TemplateCatalogEntry['itemFields']> = {
    'facility-report-metrics': reportRowFields([
        ['appointments', 'Appointments', 'number'],
        ['completed', 'Completed appointments', 'number'],
        ['active', 'Active queue', 'number'],
        ['patients', 'Patients served', 'number'],
    ]),
    'facility-report-appointments': reportRowFields([
        ['appointmentDate', 'Appointment date', 'date'],
        ['appointmentTime', 'Appointment time', 'text'],
        ['patient', 'Patient', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['status', 'Status', 'text'],
        ['referenceCode', 'Reference code', 'text'],
    ]),
    'facility-report-patients': reportRowFields([
        ['fullName', 'Patient name', 'text'],
        ['email', 'Email', 'text'],
        ['visits', 'Visit count', 'number'],
    ]),
    'facility-report-directory': reportRowFields([
        ['role', 'Role', 'text'],
        ['fullName', 'Name', 'text'],
        ['email', 'Email', 'text'],
    ]),
    'facility-report-medical-record': reportRowFields([
        ['patient', 'Patient', 'text'],
        ['appointmentDate', 'Appointment date', 'date'],
        ['status', 'Appointment status', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['diagnosis', 'Diagnosis', 'text'],
        ['prescription', 'Prescription', 'text'],
    ]),
    'facility-report-medical-certificate': reportRowFields([
        ['patient', 'Patient', 'text'],
        ['appointmentDate', 'Most recent visit', 'date'],
        ['doctor', 'Doctor', 'text'],
        ['diagnosis', 'Clinical note', 'text'],
    ]),
    'root-report-metrics': reportRowFields([
        ['measure', 'Measure', 'text'],
        ['value', 'Value', 'number'],
    ]),
    'root-report-appointments': reportRowFields([
        ['date', 'Appointment date', 'date'],
        ['time', 'Appointment time', 'text'],
        ['patient', 'Patient', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['facility', 'Facility', 'text'],
        ['status', 'Status', 'text'],
        ['reference', 'Reference code', 'text'],
    ]),
    'root-report-patients': reportRowFields([
        ['patient', 'Patient', 'text'],
        ['email', 'Email', 'text'],
        ['cityMunicipality', 'City or municipality', 'text'],
        ['appointments', 'Appointment count', 'number'],
    ]),
    'root-report-directory': reportRowFields([
        ['role', 'Role', 'text'],
        ['name', 'Name', 'text'],
        ['email', 'Email', 'text'],
        ['specialization', 'Specialization', 'text'],
    ]),
    'root-report-facilities': reportRowFields([
        ['facility', 'Facility', 'text'],
        ['type', 'Facility type', 'text'],
        ['cityMunicipality', 'City or municipality', 'text'],
        ['email', 'Email', 'text'],
        ['active', 'Active status', 'text'],
    ]),
    'root-report-schedules': reportRowFields([
        ['date', 'Schedule date', 'date'],
        ['start', 'Start time', 'text'],
        ['end', 'End time', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['facility', 'Facility', 'text'],
        ['specialization', 'Specialization', 'text'],
    ]),
    'root-report-medical-record': reportRowFields([
        ['date', 'Appointment date', 'date'],
        ['status', 'Appointment status', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['facility', 'Facility', 'text'],
        ['diagnosis', 'Diagnosis', 'text'],
        ['prescription', 'Prescription', 'text'],
    ]),
    'root-report-medical-certificate': reportRowFields([
        ['patient', 'Patient', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['facility', 'Facility', 'text'],
        ['mostRecentVisit', 'Most recent visit', 'date'],
        ['clinicalNote', 'Clinical note', 'text'],
    ]),
    'network-appointments': reportRowFields([
        ['appointmentDate', 'Appointment date', 'date'],
        ['appointmentTime', 'Appointment time', 'text'],
        ['patient', 'Patient', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['facility', 'Facility', 'text'],
        ['status', 'Status', 'text'],
        ['referenceCode', 'Reference code', 'text'],
    ]),
    'network-patients': reportRowFields([
        ['patient', 'Patient', 'text'],
        ['email', 'Email', 'text'],
        ['cityMunicipality', 'City or municipality', 'text'],
        ['appointments', 'Appointment count', 'number'],
    ]),
    'network-care-team-directory': reportRowFields([
        ['role', 'Role', 'text'],
        ['name', 'Name', 'text'],
        ['email', 'Email', 'text'],
        ['specialization', 'Specialization', 'text'],
    ]),
    'network-facilities': reportRowFields([
        ['facility', 'Facility', 'text'],
        ['type', 'Facility type', 'text'],
        ['cityMunicipality', 'City or municipality', 'text'],
        ['email', 'Email', 'text'],
        ['active', 'Active status', 'text'],
    ]),
    'network-doctor-schedules': reportRowFields([
        ['date', 'Schedule date', 'date'],
        ['start', 'Start time', 'text'],
        ['end', 'End time', 'text'],
        ['doctor', 'Doctor', 'text'],
        ['facility', 'Facility', 'text'],
        ['specialization', 'Specialization', 'text'],
    ]),
};

const reportCollectionPathByTemplate: Record<string, string> = {
    'network-appointments': 'appointments',
    'network-patients': 'rows',
    'network-care-team-directory': 'rows',
    'network-facilities': 'rows',
    'network-doctor-schedules': 'rows',
};

const escapeHtml = (value: unknown): string =>
    String(value ?? '').replace(
        /[&<>'"]/g,
        (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]!,
    );

function resolve(context: Record<string, unknown>, path: string): unknown {
    return path
        .split('.')
        .reduce<unknown>(
            (value, key) => (value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined),
            context,
        );
}

/** Returns the editor-facing, allowlisted variables for a declared data contract. */
export function variableCatalog(
    contractKey: string,
    scope: TemplateScope = 'root',
    templateSlug?: string,
): TemplateCatalogEntry[] {
    const contract = contracts[contractKey] ?? [];
    const reportFields = templateSlug ? reportFieldsByTemplate[templateSlug] : undefined;
    const collectionPath = templateSlug ? (reportCollectionPathByTemplate[templateSlug] ?? 'rows') : 'rows';
    return [
        ...contract.map((entry) =>
            entry.path === collectionPath && reportFields ? { ...entry, itemFields: reportFields } : entry,
        ),
        ...portalLinks.filter((link) => scope === 'root' || link.path !== 'portal.rootPortalUrl'),
    ];
}

/** Validates the deliberately small, escaped-only template syntax. */
export function validateTemplate(
    template: string,
    contractKey: string,
    scope: TemplateScope = 'root',
    templateSlug?: string,
): string | undefined {
    if (!template || template.length > 100_000) return 'Template HTML must be between 1 and 100,000 characters.';
    const catalog = variableCatalog(contractKey, scope, templateSlug);
    const allowed = new Set(catalog.map((entry) => entry.path));
    const tags = template.match(/{{[#/]?[^}]+}}/g) ?? [];
    const stack: string[] = [];
    for (const tag of tags) {
        const expression = tag.slice(2, -2).trim();
        if (expression.startsWith('#if ') || expression.startsWith('#each ')) {
            const path = expression.slice(expression.indexOf(' ') + 1).trim();
            if (!allowed.has(path)) return `Unknown template variable: ${path}.`;
            if (expression.startsWith('#each ') && !catalog.some((entry) => entry.path === path && entry.loopable))
                return `Only declared collections can be looped: ${path}.`;
            stack.push(expression.startsWith('#if ') ? 'if' : 'each');
        } else if (expression === '/if' || expression === '/each') {
            if (stack.pop() !== expression.slice(1)) return 'Template blocks are not balanced.';
        } else if (!allowed.has(expression) && expression !== 'this' && !expression.startsWith('this.'))
            return `Unknown template variable: ${expression}.`;
    }
    return stack.length ? 'Template blocks are not balanced.' : undefined;
}

/** Renders escaped variables, `if`, and `each`; it intentionally has no helpers or raw HTML interpolation. */
export function renderTemplate(
    template: string,
    context: Record<string, unknown>,
    contractKey: string,
    scope: TemplateScope = 'root',
    templateSlug?: string,
): string {
    const error = validateTemplate(template, contractKey, scope, templateSlug);
    if (error) throw new Error(error);
    const publicAppUrl = (process.env.PUBLIC_APP_URL ?? 'http://localhost:3710').replace(/\/$/, '');
    const contextWithPortalLinks = {
        ...context,
        portal: {
            publicRegistrationUrl: `${publicAppUrl}/register`,
            loginUrl: `${publicAppUrl}/login`,
            publicHomeUrl: publicAppUrl,
            adminPortalUrl: `${publicAppUrl}/`,
            patientPortalUrl: `${publicAppUrl}/patient`,
            rootPortalUrl: `${publicAppUrl}/root`,
        },
    };
    const render = (source: string, scope: Record<string, unknown>): string =>
        source
            .replace(/{{#each\s+([\w.]+)}}([\s\S]*?){{\/each}}/g, (_all, path: string, inner: string) => {
                const values = resolve(scope, path);
                if (!Array.isArray(values)) throw new Error(`Missing collection data: ${path}.`);
                return values.map((value) => render(inner, { ...scope, this: value })).join('');
            })
            .replace(/{{#if\s+([\w.]+)}}([\s\S]*?){{\/if}}/g, (_all, path: string, inner: string) =>
                resolve(scope, path) ? render(inner, scope) : '',
            )
            .replace(/{{\s*([\w.]+)\s*}}/g, (_all, path: string) => {
                const value = resolve(scope, path);
                if (value === undefined || value === null) throw new Error(`Missing required template data: ${path}.`);
                return escapeHtml(value);
            });
    return render(template, contextWithPortalLinks);
}

export const templateContentHash = (subject: string | null, html: string): string =>
    createHash('sha256')
        .update(`${subject ?? ''}\n${html}`)
        .digest('hex');

export const templatePlainText = (html: string): string =>
    html
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
