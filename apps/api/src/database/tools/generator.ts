import { dbConnection } from '../database.ts';
import { sql } from 'drizzle-orm';
import { StringHelper } from '@medqueue/utils';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import pluralize from 'pluralize';

/**
 * Introspects public PostgreSQL tables and generates entity types plus empty model classes.
 *
 * @remarks Related database tables: every base table in the PostgreSQL `public` schema.
 * @returns {Promise<void>} A promise that completes after generation succeeds or reports an error.
 * @example
 * pnpm --filter @medqueue/api db:generate-models
 */
(async function () {
    const tableList: Record<string, any | unknown> = (
        await dbConnection.execute(
            sql`
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
              AND table_type = 'BASE TABLE';
        `,
        )
    ).rows;
    console.log('Fetching table list..');
    if (tableList.length > 0) {
        const schemaTables: string[] = [];
        const strContents: string[] = [];
        const baseDir = `${path.resolve(process.cwd())}/src`;
        tableList.forEach((value: { table_name: string }) => {
            schemaTables.push(`${StringHelper.to.CamelCase(value.table_name)}`);
            strContents.push(
                `export type ${pluralize.singular(StringHelper.to.PascalCase(value.table_name))}Entity = typeof ${StringHelper.to.CamelCase(value.table_name)}.$inferInsert;`,
            );
        });
        console.log('Constructing entity table list..');
        strContents.unshift(`import { ${schemaTables.join(', ')} } from './migrations/schema.ts';`);
        try {
            writeFile(`${baseDir}/database/entities.ts`, strContents.join('\n'), 'utf8').then(() => {
                console.log('Entities generated successfully...');
            });
        } catch (error) {
            console.error('Error generating entities:', error);
            return;
        }
    }
})().then();
