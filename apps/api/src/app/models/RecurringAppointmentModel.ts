import { recurringAppointments } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for recurring appointments. Method parameter and return details are inherited from `CrudModel`.
 *
 * @example
 * const schedules = await RecurringAppointmentModel.findPaginated({ page: 1, pageSize: 25 });
 */
export default class RecurringAppointmentModel {
    /** CRUD API delegated to CrudModel. @see CrudModel @example `await RecurringAppointmentModel.findAll()` */
    private static readonly crud = new CrudModel(recurringAppointments, recurringAppointments.id);
    /**
     * Lists every row in the `recurring_appointments` table in primary-key order.
     *
     * @remarks Related database table: `recurring_appointments`.
     * @returns {Promise<Array<InferSelectModel<typeof recurring_appointments>>>} The table rows.
     * @example
     * const records = await RecurringAppointmentModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `recurring_appointments` table.
     *
     * @remarks Related database table: `recurring_appointments`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof recurring_appointments>>>} Rows and pagination metadata.
     * @example
     * const page = await RecurringAppointmentModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `recurring_appointments` row by its primary key.
     *
     * @remarks Related database table: `recurring_appointments`.
     * @param id {number} The `recurringAppointmentId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof recurring_appointments> | undefined>} The matching row, if present.
     * @example
     * const record = await RecurringAppointmentModel.findById(recurringAppointmentId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `recurring_appointments` table.
     *
     * @remarks Related database table: `recurring_appointments`.
     * @param values {InferInsertModel<typeof recurring_appointments>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof recurring_appointments>>} The inserted row.
     * @example
     * const record = await RecurringAppointmentModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `recurring_appointments` row by its primary key.
     *
     * @remarks Related database table: `recurring_appointments`.
     * @param id {number} The `recurringAppointmentId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof recurring_appointments>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof recurring_appointments> | undefined>} The updated row, if present.
     * @example
     * const record = await RecurringAppointmentModel.update(recurringAppointmentId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `recurring_appointments` row by its primary key.
     *
     * @remarks Related database table: `recurring_appointments`.
     * @param id {number} The `recurringAppointmentId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await RecurringAppointmentModel.deleteById(recurringAppointmentId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
