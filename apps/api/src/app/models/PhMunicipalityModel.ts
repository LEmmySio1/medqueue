import { phMunicipalities } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for Philippine municipality references. Method details are inherited from `CrudModel`.
 *
 * @example
 * const municipalities = await PhMunicipalityModel.findAll();
 */
export default class PhMunicipalityModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await PhMunicipalityModel.findAll()` */
    private static readonly crud = new CrudModel(phMunicipalities, phMunicipalities.municipalityId);
    /**
     * Lists every row in the `ph_municipalities` table in primary-key order.
     *
     * @remarks Related database table: `ph_municipalities`.
     * @returns {Promise<Array<InferSelectModel<typeof ph_municipalities>>>} The table rows.
     * @example
     * const records = await PhMunicipalityModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `ph_municipalities` table.
     *
     * @remarks Related database table: `ph_municipalities`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof ph_municipalities>>>} Rows and pagination metadata.
     * @example
     * const page = await PhMunicipalityModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `ph_municipalities` row by its primary key.
     *
     * @remarks Related database table: `ph_municipalities`.
     * @param id {number} The `municipalityId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof ph_municipalities> | undefined>} The matching row, if present.
     * @example
     * const record = await PhMunicipalityModel.findById(municipalityId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `ph_municipalities` table.
     *
     * @remarks Related database table: `ph_municipalities`.
     * @param values {InferInsertModel<typeof ph_municipalities>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof ph_municipalities>>} The inserted row.
     * @example
     * const record = await PhMunicipalityModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `ph_municipalities` row by its primary key.
     *
     * @remarks Related database table: `ph_municipalities`.
     * @param id {number} The `municipalityId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof ph_municipalities>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof ph_municipalities> | undefined>} The updated row, if present.
     * @example
     * const record = await PhMunicipalityModel.update(municipalityId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `ph_municipalities` row by its primary key.
     *
     * @remarks Related database table: `ph_municipalities`.
     * @param id {number} The `municipalityId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await PhMunicipalityModel.deleteById(municipalityId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
