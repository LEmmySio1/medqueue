import { staffFacilities } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for staff-facility assignments. Method details are inherited from `CrudModel`.
 *
 * @example
 * const assignments = await StaffFacilityModel.findPaginated({ page: 1, pageSize: 25 });
 */
export default class StaffFacilityModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await StaffFacilityModel.findAll()` */
    private static readonly crud = new CrudModel(staffFacilities, staffFacilities.id);
    /**
     * Lists every row in the `staff_facilities` table in primary-key order.
     *
     * @remarks Related database table: `staff_facilities`.
     * @returns {Promise<Array<InferSelectModel<typeof staff_facilities>>>} The table rows.
     * @example
     * const records = await StaffFacilityModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `staff_facilities` table.
     *
     * @remarks Related database table: `staff_facilities`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof staff_facilities>>>} Rows and pagination metadata.
     * @example
     * const page = await StaffFacilityModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `staff_facilities` row by its primary key.
     *
     * @remarks Related database table: `staff_facilities`.
     * @param id {number} The `assignmentId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof staff_facilities> | undefined>} The matching row, if present.
     * @example
     * const record = await StaffFacilityModel.findById(assignmentId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `staff_facilities` table.
     *
     * @remarks Related database table: `staff_facilities`.
     * @param values {InferInsertModel<typeof staff_facilities>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof staff_facilities>>} The inserted row.
     * @example
     * const record = await StaffFacilityModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `staff_facilities` row by its primary key.
     *
     * @remarks Related database table: `staff_facilities`.
     * @param id {number} The `assignmentId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof staff_facilities>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof staff_facilities> | undefined>} The updated row, if present.
     * @example
     * const record = await StaffFacilityModel.update(assignmentId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `staff_facilities` row by its primary key.
     *
     * @remarks Related database table: `staff_facilities`.
     * @param id {number} The `assignmentId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await StaffFacilityModel.deleteById(assignmentId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
