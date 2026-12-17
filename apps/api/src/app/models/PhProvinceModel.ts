import { phProvinces } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for Philippine province references. Method details are inherited from `CrudModel`.
 *
 * @example
 * const provinces = await PhProvinceModel.findAll();
 */
export default class PhProvinceModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await PhProvinceModel.findAll()` */
    private static readonly crud = new CrudModel(phProvinces, phProvinces.provinceId);
    /**
     * Lists every row in the `ph_provinces` table in primary-key order.
     *
     * @remarks Related database table: `ph_provinces`.
     * @returns {Promise<Array<InferSelectModel<typeof ph_provinces>>>} The table rows.
     * @example
     * const records = await PhProvinceModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `ph_provinces` table.
     *
     * @remarks Related database table: `ph_provinces`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof ph_provinces>>>} Rows and pagination metadata.
     * @example
     * const page = await PhProvinceModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `ph_provinces` row by its primary key.
     *
     * @remarks Related database table: `ph_provinces`.
     * @param id {number} The `provinceId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof ph_provinces> | undefined>} The matching row, if present.
     * @example
     * const record = await PhProvinceModel.findById(provinceId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `ph_provinces` table.
     *
     * @remarks Related database table: `ph_provinces`.
     * @param values {InferInsertModel<typeof ph_provinces>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof ph_provinces>>} The inserted row.
     * @example
     * const record = await PhProvinceModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `ph_provinces` row by its primary key.
     *
     * @remarks Related database table: `ph_provinces`.
     * @param id {number} The `provinceId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof ph_provinces>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof ph_provinces> | undefined>} The updated row, if present.
     * @example
     * const record = await PhProvinceModel.update(provinceId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `ph_provinces` row by its primary key.
     *
     * @remarks Related database table: `ph_provinces`.
     * @param id {number} The `provinceId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await PhProvinceModel.deleteById(provinceId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
