import { phRegions } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for Philippine region references. Method details are inherited from `CrudModel`.
 *
 * @example
 * const regions = await PhRegionModel.findAll();
 */
export default class PhRegionModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await PhRegionModel.findAll()` */
    private static readonly crud = new CrudModel(phRegions, phRegions.regionId);
    /**
     * Lists every row in the `ph_regions` table in primary-key order.
     *
     * @remarks Related database table: `ph_regions`.
     * @returns {Promise<Array<InferSelectModel<typeof ph_regions>>>} The table rows.
     * @example
     * const records = await PhRegionModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `ph_regions` table.
     *
     * @remarks Related database table: `ph_regions`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof ph_regions>>>} Rows and pagination metadata.
     * @example
     * const page = await PhRegionModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `ph_regions` row by its primary key.
     *
     * @remarks Related database table: `ph_regions`.
     * @param id {number} The `regionId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof ph_regions> | undefined>} The matching row, if present.
     * @example
     * const record = await PhRegionModel.findById(regionId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `ph_regions` table.
     *
     * @remarks Related database table: `ph_regions`.
     * @param values {InferInsertModel<typeof ph_regions>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof ph_regions>>} The inserted row.
     * @example
     * const record = await PhRegionModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `ph_regions` row by its primary key.
     *
     * @remarks Related database table: `ph_regions`.
     * @param id {number} The `regionId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof ph_regions>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof ph_regions> | undefined>} The updated row, if present.
     * @example
     * const record = await PhRegionModel.update(regionId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `ph_regions` row by its primary key.
     *
     * @remarks Related database table: `ph_regions`.
     * @param id {number} The `regionId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await PhRegionModel.deleteById(regionId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
