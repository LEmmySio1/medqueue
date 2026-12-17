import { facilities } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for facility records. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const facility = await FacilityModel.findById(facilityId);
 */
export default class FacilityModel {
    /**
     * CRUD API: `findAll()`, `findPaginated(options)`, `findById(id)`, `create(values)`, `update(id, values)`, and `deleteById(id)`.
     * @see CrudModel for parameter and return details.
     * @example `await FacilityModel.findById(facilityId)`
     */
    private static readonly crud = new CrudModel(facilities, facilities.id);
    /**
     * Lists every row in the `facilities` table in primary-key order.
     *
     * @remarks Related database table: `facilities`.
     * @returns {Promise<Array<InferSelectModel<typeof facilities>>>} The table rows.
     * @example
     * const records = await FacilityModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `facilities` table.
     *
     * @remarks Related database table: `facilities`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof facilities>>>} Rows and pagination metadata.
     * @example
     * const page = await FacilityModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `facilities` row by its primary key.
     *
     * @remarks Related database table: `facilities`.
     * @param id {number} The `facilityId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof facilities> | undefined>} The matching row, if present.
     * @example
     * const record = await FacilityModel.findById(facilityId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `facilities` table.
     *
     * @remarks Related database table: `facilities`.
     * @param values {InferInsertModel<typeof facilities>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof facilities>>} The inserted row.
     * @example
     * const record = await FacilityModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `facilities` row by its primary key.
     *
     * @remarks Related database table: `facilities`.
     * @param id {number} The `facilityId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof facilities>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof facilities> | undefined>} The updated row, if present.
     * @example
     * const record = await FacilityModel.update(facilityId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `facilities` row by its primary key.
     *
     * @remarks Related database table: `facilities`.
     * @param id {number} The `facilityId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await FacilityModel.deleteById(facilityId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
