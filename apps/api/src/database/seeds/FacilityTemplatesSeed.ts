import { sql } from 'drizzle-orm';
import { dbConnection } from '../database.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

/**
 * Assigns every facility-scoped definition to every facility that does not already have it.
 *
 * The database trigger handles future facility inserts. This reconciliation protects facilities
 * that existed before template definitions were seeded and is safe to run repeatedly.
 *
 * @returns The number of assignments created during this run.
 */
export async function FacilityTemplatesSeed(
    connection: Pick<typeof dbConnection, 'execute'> = dbConnection,
): Promise<number> {
    const inserted = await connection.execute(sql`
        insert into facility_templates (facility_id, template_definition_id, subject_template, html_template, source_definition_version)
        select f.id, d.id, d.subject_template, d.default_html, d.current_version
        from facilities f
        cross join template_definitions d
        where d.scope = 'facility'
        on conflict (facility_id, template_definition_id) do nothing
        returning id
    `);

    if (inserted.rows.length === 0) {
        SeedLogger.warning('Facility templates', 'all facility template assignments already exist; skipping.');
        return 0;
    }

    SeedLogger.success('Facility templates', `created ${inserted.rows.length} missing facility template assignments.`);
    return inserted.rows.length;
}
