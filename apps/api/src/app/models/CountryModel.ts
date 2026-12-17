import { countries } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for country records. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const countries = await CountryModel.findAll();
 */
export default class CountryModel {
    private static readonly crud = new CrudModel(countries, countries.id);
    /**
     * Lists every row in the `countries` table in primary-key order.
     *
     * @remarks Related database table: `countries`.
     * @returns {Promise<Array<InferSelectModel<typeof countries>>>} The table rows.
     * @example
     * const records = await CountryModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `countries` table.
     *
     * @remarks Related database table: `countries`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof countries>>>} Rows and pagination metadata.
     * @example
     * const page = await CountryModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `countries` row by its primary key.
     *
     * @remarks Related database table: `countries`.
     * @param id {number} The `countryId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof countries> | undefined>} The matching row, if present.
     * @example
     * const record = await CountryModel.findById(countryId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `countries` table.
     *
     * @remarks Related database table: `countries`.
     * @param values {InferInsertModel<typeof countries>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof countries>>} The inserted row.
     * @example
     * const record = await CountryModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `countries` row by its primary key.
     *
     * @remarks Related database table: `countries`.
     * @param id {number} The `countryId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof countries>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof countries> | undefined>} The updated row, if present.
     * @example
     * const record = await CountryModel.update(countryId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `countries` row by its primary key.
     *
     * @remarks Related database table: `countries`.
     * @param id {number} The `countryId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await CountryModel.deleteById(countryId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
