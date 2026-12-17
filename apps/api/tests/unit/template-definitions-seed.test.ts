import { assert, test } from 'vitest';
import {
    standardFacilityTemplateDefinitions,
    standardRootTemplateDefinitions,
    standardTemplateDefinitions,
} from '../../src/database/seeds/TemplateDefinitionsSeed.ts';
import { renderTemplate, variableCatalog } from '../../src/app/services/TemplateRenderer.ts';
import { readFileSync } from 'node:fs';

test('template-definition seed matches the protected migration catalog', () => {
    assert.equal(standardTemplateDefinitions.length, 32);
    assert.deepEqual(
        standardFacilityTemplateDefinitions.map(({ slug }) => slug),
        [
            'appointment-reminder',
            'work-schedules',
            'welcome-member',
            'medical-certificate',
            'medical-record',
            'appointment-record',
            'facility-report-metrics',
            'facility-report-appointments',
            'facility-report-patients',
            'facility-report-directory',
            'facility-report-medical-record',
            'facility-report-medical-certificate',
        ],
    );
    assert.equal(standardRootTemplateDefinitions.length, 20);
    assert.ok(standardRootTemplateDefinitions.every((definition) => definition.scope === 'global'));
    assert.ok(
        standardTemplateDefinitions
            .filter(
                (definition) =>
                    definition.slug.startsWith('facility-report-') || definition.slug.startsWith('root-report-'),
            )
            .every((definition) => definition.dataContractKey === 'report_document'),
    );
    assert.equal(new Set(standardTemplateDefinitions.map(({ slug }) => slug)).size, standardTemplateDefinitions.length);
    assert.ok(
        standardTemplateDefinitions.every(({ defaultHtml }) =>
            defaultHtml.startsWith('<!doctype html>')
                ? defaultHtml.includes('<body style="color: #000000;">')
                : defaultHtml.startsWith('<div style="color: #000000;">'),
        ),
    );
    assert.ok(
        standardTemplateDefinitions.every(({ defaultHtml }) => !defaultHtml.includes('color: true')),
        'seeded template content must never persist Tiptap parser placeholders as a color value',
    );
});

test('report templates render only the declared report-document data', () => {
    const template = standardFacilityTemplateDefinitions.find(({ slug }) => slug === 'facility-report-appointments');
    assert.ok(template);
    assert.match(
        renderTemplate(
            template.defaultHtml,
            { title: 'Appointments', summary: 'Authorized facility report.', rows: [{ line: 'MQ-123456' }] },
            'report_document',
            'facility',
        ),
        /MQ-123456/,
    );
});

test('report template catalogs expose the authorized properties for each report row', () => {
    const appointments = variableCatalog('report_document', 'facility', 'facility-report-appointments');
    const appointmentRows = appointments.find((variable) => variable.path === 'rows');
    assert.deepEqual(
        appointmentRows?.itemFields?.map((field) => field.path),
        ['line', 'appointmentDate', 'appointmentTime', 'patient', 'doctor', 'status', 'referenceCode'],
    );
    assert.match(
        renderTemplate(
            '{{#each rows}}{{this.patient}} — {{this.referenceCode}}{{/each}}',
            { rows: [{ patient: 'Alex Reyes', referenceCode: 'MQ-123456' }] },
            'report_document',
            'facility',
            'facility-report-appointments',
        ),
        /Alex Reyes — MQ-123456/,
    );
});

test('legacy network report templates expose their full collection schemas', () => {
    const appointments = variableCatalog('operational_appointments', 'root', 'network-appointments');
    const appointmentRows = appointments.find((variable) => variable.path === 'appointments');
    assert.deepEqual(
        appointmentRows?.itemFields?.map((field) => field.path),
        ['line', 'appointmentDate', 'appointmentTime', 'patient', 'doctor', 'facility', 'status', 'referenceCode'],
    );
});

test('new facilities receive protected template defaults in the creation transaction', () => {
    const controller = readFileSync(
        new URL('../../src/app/controllers/RootPortalController.ts', import.meta.url),
        'utf8',
    );
    assert.match(controller, /const facility = await dbConnection\.transaction/);
    assert.match(controller, /insert into facility_templates/);
    assert.match(controller, /where d\.scope = 'facility'/);
});
