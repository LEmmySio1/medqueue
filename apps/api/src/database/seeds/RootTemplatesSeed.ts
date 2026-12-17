import { dbConnection } from '../database.ts';
import { templateDefinitions } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';
import { standardRootTemplateDefinitions } from './TemplateDefinitionsSeed.ts';

/**
 * Restores missing root-managed template definitions without replacing root customizations.
 *
 * @returns The number of global template definitions created during this run.
 */
export async function RootTemplatesSeed(): Promise<number> {
    const inserted = await dbConnection
        .insert(templateDefinitions)
        .values(standardRootTemplateDefinitions)
        .onConflictDoNothing({ target: templateDefinitions.slug })
        .returning({ slug: templateDefinitions.slug });

    if (inserted.length === 0) {
        SeedLogger.warning('Root templates', 'all protected definitions already exist; skipping.');
        return 0;
    }

    SeedLogger.success('Root templates', `created ${inserted.length} protected definitions.`);
    return inserted.length;
}
