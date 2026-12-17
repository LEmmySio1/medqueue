import { asc, count, eq, type InferInsertModel, type InferSelectModel } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { dbConnection } from '../../database/database.ts';

export interface PageOptions {
    page?: number;
    pageSize?: number;
}

export interface PaginatedResult<T> {
    data: T[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

/**
 * Shared table repository used by the small, table-focused API models.
 * The table and primary-key column are supplied by each model, preserving the
 * correct Drizzle insert, select, and identifier types at the call site.
 */
export class CrudModel<TTable extends PgTable, TIdColumn extends PgColumn> {
    private readonly table: TTable;
    private readonly idColumn: TIdColumn;

    /**
     * Creates a repository for a table and its primary-key column.
     *
     * @remarks Related database table: the `table` argument supplied by the calling model.
     * @param table {TTable} The Drizzle table managed by this repository.
     * @param idColumn {TIdColumn} The table column used as its primary key.
     * @example
     * const repository = new CrudModel(users, users.id);
     */
    constructor(table: TTable, idColumn: TIdColumn) {
        this.table = table;
        this.idColumn = idColumn;
    }

    /**
     * Lists all records in ascending primary-key order.
     *
     * @remarks Related database table: the table configured when this repository is constructed.
     * @returns A promise resolving to every record in the configured table.
     * @example
     * const users = await userRepository.findAll();
     */
    async findAll(): Promise<InferSelectModel<TTable>[]> {
        return dbConnection
            .select()
            .from(this.table as never)
            .orderBy(asc(this.idColumn)) as Promise<InferSelectModel<TTable>[]>;
    }

    /**
     * Lists one bounded page of records in ascending primary-key order.
     *
     * @remarks Related database table: the table configured when this repository is constructed.
     * @param options {PageOptions} Optional page number and page size. Defaults to page 1 and 25 rows; page size is capped at 100.
     * @returns A promise resolving to records and their pagination metadata.
     * @example
     * const page = await userRepository.findPaginated({ page: 2, pageSize: 50 });
     */
    async findPaginated(options: PageOptions = {}): Promise<PaginatedResult<InferSelectModel<TTable>>> {
        const page = Math.max(1, Math.floor(options.page ?? 1));
        const pageSize = Math.min(100, Math.max(1, Math.floor(options.pageSize ?? 25)));
        const [{ total }] = await dbConnection.select({ total: count() }).from(this.table as never);
        const data = (await dbConnection
            .select()
            .from(this.table as never)
            .orderBy(asc(this.idColumn))
            .limit(pageSize)
            .offset((page - 1) * pageSize)) as InferSelectModel<TTable>[];

        return {
            data,
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        };
    }

    /**
     * Finds one record by its primary key.
     *
     * @remarks Related database table: the table configured when this repository is constructed.
     * @param id {TIdColumn['_']['data']} The primary-key value to look up.
     * @returns A promise resolving to the record, or `undefined` when it does not exist.
     * @example
     * const user = await userRepository.findById(userId);
     */
    async findById(id: TIdColumn['_']['data']): Promise<InferSelectModel<TTable> | undefined> {
        const records = (await dbConnection
            .select()
            .from(this.table as never)
            .where(eq(this.idColumn, id))
            .limit(1)) as InferSelectModel<TTable>[];
        const [record] = records;
        return record as InferSelectModel<TTable> | undefined;
    }

    /**
     * Inserts one record and returns the database-generated row.
     *
     * @remarks Related database table: the table configured when this repository is constructed.
     * @param values {InferInsertModel<TTable>} Values accepted by the configured table's insert model.
     * @returns A promise resolving to the inserted record.
     * @example
     * const user = await userRepository.create({ emailAddress, passwordHash, displayName, isActive: true, createdAt: new Date() });
     */
    async create(values: InferInsertModel<TTable>): Promise<InferSelectModel<TTable>> {
        const records = (await dbConnection
            .insert(this.table as never)
            .values(values as never)
            .returning()) as InferSelectModel<TTable>[];
        const [record] = records;
        return record as InferSelectModel<TTable>;
    }

    /**
     * Updates one record by its primary key.
     *
     * @remarks Related database table: the table configured when this repository is constructed.
     * @param id {TIdColumn['_']['data']} The primary-key value of the record to update.
     * @param values {Partial<InferInsertModel<TTable>>} The subset of insertable columns to change.
     * @returns A promise resolving to the updated record, or `undefined` when no record matches the ID.
     * @example
     * const user = await userRepository.update(userId, { displayName: 'Updated name' });
     */
    async update(
        id: TIdColumn['_']['data'],
        values: Partial<InferInsertModel<TTable>>,
    ): Promise<InferSelectModel<TTable> | undefined> {
        const records = (await dbConnection
            .update(this.table as never)
            .set(values as never)
            .where(eq(this.idColumn, id))
            .returning()) as InferSelectModel<TTable>[];
        const [record] = records;
        return record as InferSelectModel<TTable> | undefined;
    }

    /**
     * Physically deletes one record by its primary key.
     *
     * @remarks Related database table: the table configured when this repository is constructed.
     * @param id {TIdColumn['_']['data']} The primary-key value of the record to delete.
     * @returns A promise resolving to `true` when a record was deleted.
     * @example
     * const deleted = await userRepository.deleteById(userId);
     */
    async deleteById(id: TIdColumn['_']['data']): Promise<boolean> {
        const deleted = await dbConnection
            .delete(this.table as never)
            .where(eq(this.idColumn, id))
            .returning({ id: this.idColumn });
        return deleted.length > 0;
    }
}
