import { userRoles } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for user-role assignments. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const assignment = await UserRoleModel.findById(userRoleId);
 */
export default class UserRoleModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await UserRoleModel.findById(userRoleId)` */
    private static readonly crud = new CrudModel(userRoles, userRoles.id);
    /**
     * Lists every row in the `user_roles` table in primary-key order.
     *
     * @remarks Related database table: `user_roles`.
     * @returns {Promise<Array<InferSelectModel<typeof user_roles>>>} The table rows.
     * @example
     * const records = await UserRoleModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `user_roles` table.
     *
     * @remarks Related database table: `user_roles`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof user_roles>>>} Rows and pagination metadata.
     * @example
     * const page = await UserRoleModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `user_roles` row by its primary key.
     *
     * @remarks Related database table: `user_roles`.
     * @param id {number} The `userRoleId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof user_roles> | undefined>} The matching row, if present.
     * @example
     * const record = await UserRoleModel.findById(userRoleId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `user_roles` table.
     *
     * @remarks Related database table: `user_roles`.
     * @param values {InferInsertModel<typeof user_roles>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof user_roles>>} The inserted row.
     * @example
     * const record = await UserRoleModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `user_roles` row by its primary key.
     *
     * @remarks Related database table: `user_roles`.
     * @param id {number} The `userRoleId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof user_roles>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof user_roles> | undefined>} The updated row, if present.
     * @example
     * const record = await UserRoleModel.update(userRoleId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `user_roles` row by its primary key.
     *
     * @remarks Related database table: `user_roles`.
     * @param id {number} The `userRoleId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await UserRoleModel.deleteById(userRoleId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
