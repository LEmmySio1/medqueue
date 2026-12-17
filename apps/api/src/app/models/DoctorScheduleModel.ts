import { doctorSchedules } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for doctor schedules. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const schedules = await DoctorScheduleModel.findPaginated({ page: 1, pageSize: 25 });
 */
export default class DoctorScheduleModel {
    /**
     * CRUD API: `findAll()`, `findPaginated(options)`, `findById(id)`, `create(values)`, `update(id, values)`, and `deleteById(id)`.
     * @see CrudModel for parameter and return details.
     * @example `await DoctorScheduleModel.findById(scheduleId)`
     */
    private static readonly crud = new CrudModel(doctorSchedules, doctorSchedules.id);
    /**
     * Lists every row in the `doctor_schedules` table in primary-key order.
     *
     * @remarks Related database table: `doctor_schedules`.
     * @returns {Promise<Array<InferSelectModel<typeof doctor_schedules>>>} The table rows.
     * @example
     * const records = await DoctorScheduleModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `doctor_schedules` table.
     *
     * @remarks Related database table: `doctor_schedules`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof doctor_schedules>>>} Rows and pagination metadata.
     * @example
     * const page = await DoctorScheduleModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `doctor_schedules` row by its primary key.
     *
     * @remarks Related database table: `doctor_schedules`.
     * @param id {number} The `scheduleId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof doctor_schedules> | undefined>} The matching row, if present.
     * @example
     * const record = await DoctorScheduleModel.findById(scheduleId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `doctor_schedules` table.
     *
     * @remarks Related database table: `doctor_schedules`.
     * @param values {InferInsertModel<typeof doctor_schedules>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof doctor_schedules>>} The inserted row.
     * @example
     * const record = await DoctorScheduleModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `doctor_schedules` row by its primary key.
     *
     * @remarks Related database table: `doctor_schedules`.
     * @param id {number} The `scheduleId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof doctor_schedules>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof doctor_schedules> | undefined>} The updated row, if present.
     * @example
     * const record = await DoctorScheduleModel.update(scheduleId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `doctor_schedules` row by its primary key.
     *
     * @remarks Related database table: `doctor_schedules`.
     * @param id {number} The `scheduleId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await DoctorScheduleModel.deleteById(scheduleId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
