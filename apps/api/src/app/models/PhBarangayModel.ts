import { phBarangays } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for Philippine barangay references. Method details are inherited from `CrudModel`.
 *
 * @example
 * const barangays = await PhBarangayModel.findPaginated({ page: 1, pageSize: 25 });
 */
export default class PhBarangayModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await PhBarangayModel.findAll()` */
    private static readonly crud = new CrudModel(phBarangays, phBarangays.barangayId);
    /**
     * Lists every row in the `ph_barangays` table in primary-key order.
     *
     * @remarks Related database table: `ph_barangays`.
     * @returns {Promise<Array<InferSelectModel<typeof ph_barangays>>>} The table rows.
     * @example
     * const records = await PhBarangayModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `ph_barangays` table.
     *
     * @remarks Related database table: `ph_barangays`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof ph_barangays>>>} Rows and pagination metadata.
     * @example
     * const page = await PhBarangayModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `ph_barangays` row by its primary key.
     *
     * @remarks Related database table: `ph_barangays`.
     * @param id {number} The `barangayId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof ph_barangays> | undefined>} The matching row, if present.
     * @example
     * const record = await PhBarangayModel.findById(barangayId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `ph_barangays` table.
     *
     * @remarks Related database table: `ph_barangays`.
     * @param values {InferInsertModel<typeof ph_barangays>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof ph_barangays>>} The inserted row.
     * @example
     * const record = await PhBarangayModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `ph_barangays` row by its primary key.
     *
     * @remarks Related database table: `ph_barangays`.
     * @param id {number} The `barangayId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof ph_barangays>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof ph_barangays> | undefined>} The updated row, if present.
     * @example
     * const record = await PhBarangayModel.update(barangayId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `ph_barangays` row by its primary key.
     *
     * @remarks Related database table: `ph_barangays`.
     * @param id {number} The `barangayId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await PhBarangayModel.deleteById(barangayId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
