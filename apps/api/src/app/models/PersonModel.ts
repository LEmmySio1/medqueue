import { person } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for person records. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const person = await PersonModel.findById(personId);
 */
export default class PersonModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await PersonModel.findById(personId)` */
    private static readonly crud = new CrudModel(person, person.id);
    /**
     * Lists every row in the `person` table in primary-key order.
     *
     * @remarks Related database table: `person`.
     * @returns {Promise<Array<InferSelectModel<typeof person>>>} The table rows.
     * @example
     * const records = await PersonModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `person` table.
     *
     * @remarks Related database table: `person`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof person>>>} Rows and pagination metadata.
     * @example
     * const page = await PersonModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `person` row by its primary key.
     *
     * @remarks Related database table: `person`.
     * @param id {number} The `personId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof person> | undefined>} The matching row, if present.
     * @example
     * const record = await PersonModel.findById(personId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `person` table.
     *
     * @remarks Related database table: `person`.
     * @param values {InferInsertModel<typeof person>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof person>>} The inserted row.
     * @example
     * const record = await PersonModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `person` row by its primary key.
     *
     * @remarks Related database table: `person`.
     * @param id {number} The `personId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof person>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof person> | undefined>} The updated row, if present.
     * @example
     * const record = await PersonModel.update(personId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `person` row by its primary key.
     *
     * @remarks Related database table: `person`.
     * @param id {number} The `personId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await PersonModel.deleteById(personId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
