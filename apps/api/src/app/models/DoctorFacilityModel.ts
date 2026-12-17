import { doctorFacilities } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for doctor-facility assignments. Method details are inherited from `CrudModel`.
 *
 * @example
 * const assignments = await DoctorFacilityModel.findPaginated({ page: 1, pageSize: 25 });
 */
export default class DoctorFacilityModel {
    /**
     * CRUD API: `findAll()`, `findPaginated(options)`, `findById(id)`, `create(values)`, `update(id, values)`, and `deleteById(id)`.
     * @see CrudModel for parameter and return details.
     * @example `await DoctorFacilityModel.findById(assignmentId)`
     */
    private static readonly crud = new CrudModel(doctorFacilities, doctorFacilities.id);
    /**
     * Lists every row in the `doctor_facilities` table in primary-key order.
     *
     * @remarks Related database table: `doctor_facilities`.
     * @returns {Promise<Array<InferSelectModel<typeof doctor_facilities>>>} The table rows.
     * @example
     * const records = await DoctorFacilityModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `doctor_facilities` table.
     *
     * @remarks Related database table: `doctor_facilities`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof doctor_facilities>>>} Rows and pagination metadata.
     * @example
     * const page = await DoctorFacilityModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `doctor_facilities` row by its primary key.
     *
     * @remarks Related database table: `doctor_facilities`.
     * @param id {number} The `assignmentId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof doctor_facilities> | undefined>} The matching row, if present.
     * @example
     * const record = await DoctorFacilityModel.findById(assignmentId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `doctor_facilities` table.
     *
     * @remarks Related database table: `doctor_facilities`.
     * @param values {InferInsertModel<typeof doctor_facilities>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof doctor_facilities>>} The inserted row.
     * @example
     * const record = await DoctorFacilityModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `doctor_facilities` row by its primary key.
     *
     * @remarks Related database table: `doctor_facilities`.
     * @param id {number} The `assignmentId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof doctor_facilities>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof doctor_facilities> | undefined>} The updated row, if present.
     * @example
     * const record = await DoctorFacilityModel.update(assignmentId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `doctor_facilities` row by its primary key.
     *
     * @remarks Related database table: `doctor_facilities`.
     * @param id {number} The `assignmentId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await DoctorFacilityModel.deleteById(assignmentId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
