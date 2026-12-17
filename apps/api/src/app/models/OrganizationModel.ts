import { organizations } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for organization records. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const organizations = await OrganizationModel.findAll();
 */
export default class OrganizationModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await OrganizationModel.findAll()` */
    private static readonly crud = new CrudModel(organizations, organizations.id);
    /**
     * Lists every row in the `organizations` table in primary-key order.
     *
     * @remarks Related database table: `organizations`.
     * @returns {Promise<Array<InferSelectModel<typeof organizations>>>} The table rows.
     * @example
     * const records = await OrganizationModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `organizations` table.
     *
     * @remarks Related database table: `organizations`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof organizations>>>} Rows and pagination metadata.
     * @example
     * const page = await OrganizationModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `organizations` row by its primary key.
     *
     * @remarks Related database table: `organizations`.
     * @param id {number} The `organizationId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof organizations> | undefined>} The matching row, if present.
     * @example
     * const record = await OrganizationModel.findById(organizationId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `organizations` table.
     *
     * @remarks Related database table: `organizations`.
     * @param values {InferInsertModel<typeof organizations>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof organizations>>} The inserted row.
     * @example
     * const record = await OrganizationModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `organizations` row by its primary key.
     *
     * @remarks Related database table: `organizations`.
     * @param id {number} The `organizationId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof organizations>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof organizations> | undefined>} The updated row, if present.
     * @example
     * const record = await OrganizationModel.update(organizationId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `organizations` row by its primary key.
     *
     * @remarks Related database table: `organizations`.
     * @param id {number} The `organizationId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await OrganizationModel.deleteById(organizationId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
