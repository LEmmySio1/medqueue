import { doctors } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for doctor records. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const doctor = await DoctorModel.findById(doctorId);
 */
export default class DoctorModel {
    /**
     * CRUD API: `findAll()`, `findPaginated(options)`, `findById(id)`, `create(values)`, `update(id, values)`, and `deleteById(id)`.
     * @see CrudModel for parameter and return details.
     * @example `await DoctorModel.findById(doctorId)`
     */
    private static readonly crud = new CrudModel(doctors, doctors.id);
    /**
     * Lists every row in the `doctors` table in primary-key order.
     *
     * @remarks Related database table: `doctors`.
     * @returns {Promise<Array<InferSelectModel<typeof doctors>>>} The table rows.
     * @example
     * const records = await DoctorModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `doctors` table.
     *
     * @remarks Related database table: `doctors`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof doctors>>>} Rows and pagination metadata.
     * @example
     * const page = await DoctorModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `doctors` row by its primary key.
     *
     * @remarks Related database table: `doctors`.
     * @param id {number} The `doctorId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof doctors> | undefined>} The matching row, if present.
     * @example
     * const record = await DoctorModel.findById(doctorId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `doctors` table.
     *
     * @remarks Related database table: `doctors`.
     * @param values {InferInsertModel<typeof doctors>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof doctors>>} The inserted row.
     * @example
     * const record = await DoctorModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `doctors` row by its primary key.
     *
     * @remarks Related database table: `doctors`.
     * @param id {number} The `doctorId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof doctors>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof doctors> | undefined>} The updated row, if present.
     * @example
     * const record = await DoctorModel.update(doctorId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `doctors` row by its primary key.
     *
     * @remarks Related database table: `doctors`.
     * @param id {number} The `doctorId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await DoctorModel.deleteById(doctorId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
