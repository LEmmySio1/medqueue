import { appointments } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

/**
 * Data-access facade for appointment records.
 * Delegated method parameters and return values are documented by `CrudModel`.
 *
 * @example
 * const appointments = await AppointmentModel.findPaginated({ page: 1, pageSize: 25 });
 * const appointment = await AppointmentModel.findById(appointmentId);
 */
export default class AppointmentModel {
    private static readonly crud = new CrudModel(appointments, appointments.id);
    /**
     * Lists every row in the `appointments` table in primary-key order.
     *
     * @remarks Related database table: `appointments`.
     * @returns {Promise<Array<InferSelectModel<typeof appointments>>>} The table rows.
     * @example
     * const records = await AppointmentModel.findAll();
     */
    static readonly findAll = this.crud.findAll.bind(this.crud);
    /**
     * Lists one bounded page of rows from the `appointments` table.
     *
     * @remarks Related database table: `appointments`.
     * @param options {PageOptions} Optional pagination values; `page` and `pageSize` are numbers.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof appointments>>>} Rows and pagination metadata.
     * @example
     * const page = await AppointmentModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /**
     * Finds one `appointments` row by its primary key.
     *
     * @remarks Related database table: `appointments`.
     * @param id {number} The `appointmentId` primary-key value.
     * @returns {Promise<InferSelectModel<typeof appointments> | undefined>} The matching row, if present.
     * @example
     * const record = await AppointmentModel.findById(appointmentId);
     */
    static readonly findById = this.crud.findById.bind(this.crud);
    /**
     * Inserts a row into the `appointments` table.
     *
     * @remarks Related database table: `appointments`.
     * @param values {InferInsertModel<typeof appointments>} Values accepted by the table's insert schema.
     * @returns {Promise<InferSelectModel<typeof appointments>>} The inserted row.
     * @example
     * const record = await AppointmentModel.create(values);
     */
    static readonly create = this.crud.create.bind(this.crud);
    /**
     * Updates a `appointments` row by its primary key.
     *
     * @remarks Related database table: `appointments`.
     * @param id {number} The `appointmentId` primary-key value.
     * @param values {Partial<InferInsertModel<typeof appointments>>} The column values to change.
     * @returns {Promise<InferSelectModel<typeof appointments> | undefined>} The updated row, if present.
     * @example
     * const record = await AppointmentModel.update(appointmentId, values);
     */
    static readonly update = this.crud.update.bind(this.crud);
    /**
     * Physically deletes a `appointments` row by its primary key.
     *
     * @remarks Related database table: `appointments`.
     * @param id {number} The `appointmentId` primary-key value.
     * @returns {Promise<boolean>} Whether a row was deleted.
     * @example
     * const deleted = await AppointmentModel.deleteById(appointmentId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
