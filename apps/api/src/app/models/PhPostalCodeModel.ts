import { phPostalCodes } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for Philippine postal-code references. Method details are inherited from `CrudModel`.
 *
 * @example
 * const postalCode = await PhPostalCodeModel.findById(postalId);
 */
export default class PhPostalCodeModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await PhPostalCodeModel.findById(postalId)` */
    private static readonly crud = new CrudModel(phPostalCodes, phPostalCodes.postalId);
    /**
     * Lists every row in the `ph_postal_codes` table in primary-key order.
     *
     * @remarks Related database table: `ph_postal_codes`.
     * @returns {Promise<Array<InferSelectModel<typeof ph_postal_codes>>>} The table rows.
     * @example
     * const records = await PhPostalCodeModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `ph_postal_codes` table.
     *
     * @remarks Related database table: `ph_postal_codes`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof ph_postal_codes>>>} Rows and pagination metadata.
     * @example
     * const page = await PhPostalCodeModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `ph_postal_codes` row by its primary key.
     *
     * @remarks Related database table: `ph_postal_codes`.
     * @param id {number} The `postalId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof ph_postal_codes> | undefined>} The matching row, if present.
     * @example
     * const record = await PhPostalCodeModel.findById(postalId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `ph_postal_codes` table.
     *
     * @remarks Related database table: `ph_postal_codes`.
     * @param values {InferInsertModel<typeof ph_postal_codes>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof ph_postal_codes>>} The inserted row.
     * @example
     * const record = await PhPostalCodeModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `ph_postal_codes` row by its primary key.
     *
     * @remarks Related database table: `ph_postal_codes`.
     * @param id {number} The `postalId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof ph_postal_codes>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof ph_postal_codes> | undefined>} The updated row, if present.
     * @example
     * const record = await PhPostalCodeModel.update(postalId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `ph_postal_codes` row by its primary key.
     *
     * @remarks Related database table: `ph_postal_codes`.
     * @param id {number} The `postalId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await PhPostalCodeModel.deleteById(postalId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
