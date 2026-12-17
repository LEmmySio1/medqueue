import { dbConnection } from '../database.ts';
import { sql } from 'drizzle-orm';
import { templateDefinitions } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

const defaultTextColor = '#000000';

/** Ensures seeded editor content remains legible on the Template Manager document canvas. */
function withDefaultTextColor<Definition extends typeof templateDefinitions.$inferInsert>(
    definition: Definition,
): Definition {
    const colorStyle = `color: ${defaultTextColor};`;
    const defaultHtml = definition.defaultHtml;

    return {
        ...definition,
        defaultHtml: defaultHtml.startsWith('<!doctype html>')
            ? defaultHtml.replace('<body>', `<body style="${colorStyle}">`)
            : `<div style="${colorStyle}">${defaultHtml}</div>`,
    };
}

/** Protected template catalog shipped with the template and file-management migration. */
const baseStandardTemplateDefinitions: Array<typeof templateDefinitions.$inferInsert> = [
    {
        slug: 'appointment-reminder',
        scope: 'facility',
        kind: 'email',
        name: 'Appointment reminder',
        description: 'Appointment reminder email.',
        subjectTemplate: 'Appointment update: {{appointment.referenceCode}}',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>Appointment update</h1><p>Hello {{patient.name}},</p><p>Your appointment at {{facility.name}} with Dr. {{doctor.name}} is {{appointment.dateTime}}. Reference: {{appointment.referenceCode}}.</p><p><a href="{{portal.patientPortalUrl}}">View your appointments</a></p></td></tr></table>',
        dataContractKey: 'appointment_reminder',
    },
    {
        slug: 'work-schedules',
        scope: 'facility',
        kind: 'email',
        name: 'Work schedules',
        description: 'Staff schedule email.',
        subjectTemplate: 'Your MedQueue schedule',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>Work schedule</h1><p>Your upcoming facility schedule is below.</p>{{#each schedules}}<p>{{this.date}} {{this.time}}</p>{{/each}}<p><a href="{{portal.adminPortalUrl}}">Open the facility portal</a></p></td></tr></table>',
        dataContractKey: 'work_schedules',
    },
    {
        slug: 'welcome-member',
        scope: 'facility',
        kind: 'email',
        name: 'Welcome member',
        description: 'Facility member welcome email.',
        subjectTemplate: 'Welcome to MedQueue Flow',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>Welcome to the care team</h1><p>Hello {{member.name}},</p><p>Your facility access is ready.</p><p><a href="{{portal.loginUrl}}">Sign in to MedQueue Flow</a></p></td></tr></table>',
        dataContractKey: 'welcome_member',
    },
    {
        slug: 'medical-certificate',
        scope: 'facility',
        kind: 'report',
        name: 'Medical certificate',
        description: 'Authorized patient certificate.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Medical certificate</h1><p>Patient: {{patient.name}}</p><p>This certificate is issued from the authorized facility care record.</p>',
        dataContractKey: 'medical_certificate',
    },
    {
        slug: 'medical-record',
        scope: 'facility',
        kind: 'report',
        name: 'Medical record',
        description: 'Authorized patient medical record.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Medical record</h1><p>Patient: {{patient.name}}</p><p>This record contains authorized facility clinical information.</p>',
        dataContractKey: 'medical_record',
    },
    {
        slug: 'appointment-record',
        scope: 'facility',
        kind: 'report',
        name: 'Appointment record',
        description: 'One selected patient appointment only.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Appointment record</h1><p>Reference: {{appointment.referenceCode}}</p><p><a href="{{portal.adminPortalUrl}}">Open the facility portal</a></p>',
        dataContractKey: 'appointment_record',
    },
    {
        slug: 'welcome-patient',
        scope: 'global',
        kind: 'email',
        name: 'Welcome patient',
        description: 'Patient welcome email.',
        subjectTemplate: 'Welcome to MedQueue Flow',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>Welcome to MedQueue Flow</h1><p>Hello {{patient.name}},</p><p>Find care and manage your appointments in your patient portal.</p><p><a href="{{portal.patientPortalUrl}}">Open your patient portal</a></p></td></tr></table>',
        dataContractKey: 'welcome_patient',
    },
    {
        slug: 'welcome-facility',
        scope: 'global',
        kind: 'email',
        name: 'Welcome facility',
        description: 'Facility welcome email.',
        subjectTemplate: 'Welcome to MedQueue Flow',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>Welcome to MedQueue Flow</h1><p>{{facility.name}} is ready to join the care network.</p><p><a href="{{portal.adminPortalUrl}}">Open the facility portal</a></p></td></tr></table>',
        dataContractKey: 'welcome_facility',
    },
    {
        slug: 'network-appointment-reminder',
        scope: 'global',
        kind: 'email',
        name: 'Network appointment reminder',
        description: 'Root portal appointment notification email.',
        subjectTemplate: 'Appointment update: {{appointment.referenceCode}}',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>Appointment update</h1><p>Hello {{patient.name}},</p><p>Your appointment at {{facility.name}} with Dr. {{doctor.name}} is {{appointment.dateTime}}. Reference: {{appointment.referenceCode}}.</p><p><a href="{{portal.patientPortalUrl}}">View your appointments</a></p></td></tr></table>',
        dataContractKey: 'appointment_reminder',
    },
    {
        slug: 'newsletter',
        scope: 'global',
        kind: 'email',
        name: 'Newsletter',
        description: 'Newsletter email.',
        subjectTemplate: 'MedQueue Flow newsletter',
        defaultHtml:
            '<table role="presentation"><tr><td><h1>MedQueue Flow newsletter</h1><p>Hello {{recipient.name}},</p><p>Stay connected with the latest care-network updates.</p><p><a href="{{portal.publicHomeUrl}}">Visit MedQueue Flow</a></p></td></tr></table>',
        dataContractKey: 'newsletter',
    },
    {
        slug: 'network-metrics',
        scope: 'global',
        kind: 'report',
        name: 'Network metrics',
        description: 'Network aggregate report.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Network metrics</h1><p>Aggregate care-network activity.</p>{{#each facilityTrends}}<p>{{this.name}}: {{this.total}}</p>{{/each}}<p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p>',
        dataContractKey: 'network_metrics',
    },
    {
        slug: 'network-appointments',
        scope: 'global',
        kind: 'report',
        name: 'Appointments',
        description: 'Network operational appointments.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Appointments</h1><p>Authorized network operational appointments.</p>{{#each appointments}}<p>{{this.referenceCode}}</p>{{/each}}<p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p>',
        dataContractKey: 'operational_appointments',
    },
    {
        slug: 'network-patients',
        scope: 'global',
        kind: 'report',
        name: 'Patients',
        description: 'Network patient report.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Patients</h1><p>Authorized network patient directory.</p>{{#each rows}}<p>{{this.name}}</p>{{/each}}<p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p>',
        dataContractKey: 'network_directory',
    },
    {
        slug: 'network-care-team-directory',
        scope: 'global',
        kind: 'report',
        name: 'Care team directory',
        description: 'Network care-team report.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Care team directory</h1><p>Authorized network care-team directory.</p>{{#each rows}}<p>{{this.name}}</p>{{/each}}<p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p>',
        dataContractKey: 'network_directory',
    },
    {
        slug: 'network-facilities',
        scope: 'global',
        kind: 'report',
        name: 'Facilities',
        description: 'Network facility report.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Facilities</h1><p>Authorized network facility directory.</p>{{#each rows}}<p>{{this.name}}</p>{{/each}}<p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p>',
        dataContractKey: 'network_directory',
    },
    {
        slug: 'network-doctor-schedules',
        scope: 'global',
        kind: 'report',
        name: 'Doctor schedules',
        description: 'Network schedule report.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Doctor schedules</h1><p>Authorized network schedule directory.</p>{{#each rows}}<p>{{this.name}}</p>{{/each}}<p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p>',
        dataContractKey: 'network_directory',
    },
    {
        slug: 'network-medical-record',
        scope: 'global',
        kind: 'report',
        name: 'Medical record',
        description: 'Network authorized medical record.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Medical record</h1><p>Patient: {{patient.name}}</p><p>This record contains authorized network clinical information.</p>',
        dataContractKey: 'medical_record',
    },
    {
        slug: 'network-medical-certificate',
        scope: 'global',
        kind: 'report',
        name: 'Medical certificate',
        description: 'Network authorized medical certificate.',
        subjectTemplate: null,
        defaultHtml:
            '<h1>Medical certificate</h1><p>Patient: {{patient.name}}</p><p>This certificate is issued from the authorized network care record.</p>',
        dataContractKey: 'medical_certificate',
    },
    ...(['metrics', 'appointments', 'patients', 'directory', 'medical-record', 'medical-certificate'] as const).map(
        (kind) => ({
            slug: `facility-report-${kind}`,
            scope: 'facility' as const,
            kind: 'report' as const,
            name: `Facility ${kind.replace(/-/g, ' ')} report`,
            description: `Facility-scoped ${kind.replace(/-/g, ' ')} PDF export.`,
            subjectTemplate: null,
            defaultHtml:
                '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{{title}}</title></head><body><header><h1>{{title}}</h1><p>{{summary}}</p></header><main><ul>{{#each rows}}<li>{{this.line}}</li>{{/each}}</ul></main><footer><p><a href="{{portal.adminPortalUrl}}">Open the facility portal</a></p><p>Private and confidential · Authorized access only</p></footer></body></html>',
            dataContractKey: 'report_document',
        }),
    ),
    ...(
        [
            'metrics',
            'appointments',
            'patients',
            'directory',
            'facilities',
            'schedules',
            'medical-record',
            'medical-certificate',
        ] as const
    ).map((kind) => ({
        slug: `root-report-${kind}`,
        scope: 'global' as const,
        kind: 'report' as const,
        name: `Network ${kind.replace(/-/g, ' ')} report`,
        description: `Database-wide ${kind.replace(/-/g, ' ')} PDF export.`,
        subjectTemplate: null,
        defaultHtml:
            '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{{title}}</title></head><body><header><h1>{{title}}</h1><p>{{summary}}</p></header><main><ul>{{#each rows}}<li>{{this.line}}</li>{{/each}}</ul></main><footer><p><a href="{{portal.rootPortalUrl}}">Open the root portal</a></p><p>Private and confidential · Authorized access only</p></footer></body></html>',
        dataContractKey: 'report_document',
    })),
];

export const standardTemplateDefinitions = baseStandardTemplateDefinitions.map(withDefaultTextColor);

/** Immutable definitions copied into each facility's independent template assignments. */
export const standardFacilityTemplateDefinitions = standardTemplateDefinitions.filter(
    (definition) => definition.scope === 'facility',
);

/** Immutable, database-wide definitions managed only from the root workspace. */
export const standardRootTemplateDefinitions = standardTemplateDefinitions.filter(
    (definition) => definition.scope === 'global',
);

const malformedTemplateToken = /{{\s*(?:true|null)\s*}}/;

/** Detects legacy editor placeholders that are not valid template variables. */
export const hasMalformedTemplateToken = (template: string): boolean => malformedTemplateToken.test(template);

/** Restores only legacy editor-corrupted defaults; valid author customizations remain untouched. */
async function repairMalformedTemplateDefaults(): Promise<number> {
    let repaired = 0;
    for (const definition of standardTemplateDefinitions) {
        const definitionRepair = await dbConnection.execute(sql`
            update template_definitions
            set default_html = ${definition.defaultHtml}, updated_at = now()
            where slug = ${definition.slug} and default_html ~ ${malformedTemplateToken.source}
            returning id
        `);
        repaired += definitionRepair.rows.length;

        const assignmentRepair = await dbConnection.execute(sql`
            update facility_templates template
            set html_template = definition.default_html,
                source_definition_version = definition.current_version,
                updated_at = now()
            from template_definitions definition
            where template.template_definition_id = definition.id
              and definition.slug = ${definition.slug}
              and template.html_template ~ ${malformedTemplateToken.source}
            returning template.id
        `);
        repaired += assignmentRepair.rows.length;
    }
    return repaired;
}

/**
 * Adds migration-owned facility template definitions without overwriting customizations.
 *
 * @returns The number of definitions created during this run.
 */
export async function TemplateDefinitionsSeed(): Promise<number> {
    const inserted = await dbConnection
        .insert(templateDefinitions)
        .values(standardFacilityTemplateDefinitions)
        .onConflictDoNothing({ target: templateDefinitions.slug })
        .returning({ slug: templateDefinitions.slug });

    const repaired = await repairMalformedTemplateDefaults();
    if (inserted.length === 0 && repaired === 0) {
        SeedLogger.warning('Facility template definitions', 'all protected definitions already exist; skipping.');
        return 0;
    }

    SeedLogger.success(
        'Facility template definitions',
        `created ${inserted.length} protected definitions; repaired ${repaired} malformed legacy templates.`,
    );
    return inserted.length + repaired;
}
