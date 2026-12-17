import { specializations } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for medical specializations. Method details are inherited from `CrudModel`.
 *
 * @example
 * const specializations = await SpecializationModel.findAll();
 */
export default class SpecializationModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await SpecializationModel.findAll()` */
    private static readonly crud = new CrudModel(specializations, specializations.id);
    /**
     * Lists every row in the `specializations` table in primary-key order.
     *
     * @remarks Related database table: `specializations`.
     * @returns {Promise<Array<InferSelectModel<typeof specializations>>>} The table rows.
     * @example
     * const records = await SpecializationModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `specializations` table.
     *
     * @remarks Related database table: `specializations`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof specializations>>>} Rows and pagination metadata.
     * @example
     * const page = await SpecializationModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `specializations` row by its primary key.
     *
     * @remarks Related database table: `specializations`.
     * @param id {number} The `specializationId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof specializations> | undefined>} The matching row, if present.
     * @example
     * const record = await SpecializationModel.findById(specializationId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `specializations` table.
     *
     * @remarks Related database table: `specializations`.
     * @param values {InferInsertModel<typeof specializations>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof specializations>>} The inserted row.
     * @example
     * const record = await SpecializationModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `specializations` row by its primary key.
     *
     * @remarks Related database table: `specializations`.
     * @param id {number} The `specializationId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof specializations>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof specializations> | undefined>} The updated row, if present.
     * @example
     * const record = await SpecializationModel.update(specializationId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `specializations` row by its primary key.
     *
     * @remarks Related database table: `specializations`.
     * @param id {number} The `specializationId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await SpecializationModel.deleteById(specializationId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
