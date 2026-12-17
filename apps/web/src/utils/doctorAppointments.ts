import { formatDisplayDate, formatDisplayTime } from './dateTime.ts';

/** Formats a scheduled time for the doctor’s daily list. @example formatDoctorAppointmentTime('09:30:00') */
export function formatDoctorAppointmentTime(value: string | null): string {
    return formatDisplayTime(value);
}

/** Formats the scheduled calendar date without shifting its day across time zones. @example formatDoctorAppointmentDate('2026-09-23') */
export function formatDoctorAppointmentDate(value: string): string {
    return formatDisplayDate(value, 'Date Pending');
} /**
 * Defines the doctor Appointment Status type.
 * @example
 * const value: DoctorAppointmentStatus = undefined as DoctorAppointmentStatus;
 */

export type DoctorAppointmentStatus = 'ongoing' | 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'referred';

/**
 * Defines the doctor Appointment Filter type.
 * @example
 * const value: DoctorAppointmentFilter = undefined as DoctorAppointmentFilter;
 */

export type DoctorAppointmentFilter = 'all' | DoctorAppointmentStatus;

/** Selects the allowed doctor card action. @example doctorAppointmentAction('confirmed', false) */
export function doctorAppointmentAction(
    status: DoctorAppointmentStatus,
    hasOngoing: boolean,
    hasOutcome = false,
): 'queue-in' | 'complete' | null {
    if (status === 'ongoing') return hasOutcome ? 'complete' : null;
    if (status === 'confirmed') return hasOngoing ? null : 'queue-in';
    return null;
}

/**
 * Stores status Order for the current module operation.
 * @type {Record<DoctorAppointmentStatus, number>}
 * @example
 * const statusOrder = value;
 */

const statusOrder: Record<DoctorAppointmentStatus, number> = {
    ongoing: 0,
    confirmed: 1,
    pending: 2,
    completed: 3,
    cancelled: 4,
    referred: 5,
};

/** Orders the daily deck by visit state while preserving time order within each state. @example orderDoctorAppointmentCards([{status: 'confirmed'}, {status: 'ongoing'}]) */
export function orderDoctorAppointmentCards<
    T extends {
        /**
         * Represents status.
         * @type {DoctorAppointmentStatus}
         * @example
         * status: undefined
         */
        status: DoctorAppointmentStatus;
    },
>(appointments: T[]): T[] {
    return [...appointments].sort((left, right) => statusOrder[left.status] - statusOrder[right.status]);
}

/** Filters the full daily deck for the selected status. @example filterDoctorAppointmentCards(cards, 'completed') */
export function filterDoctorAppointmentCards<
    T extends {
        /**
         * Represents status.
         * @type {DoctorAppointmentStatus}
         * @example
         * status: undefined
         */
        status: DoctorAppointmentStatus;
    },
>(appointments: T[], filter: DoctorAppointmentFilter): T[] {
    return filter === 'all' ? appointments : appointments.filter((appointment) => appointment.status === filter);
}

/** Filters a daily facility queue by both status and appointed doctor. @example filterFacilityDoctorAppointmentCards(cards, 'confirmed', '12') */
export function filterFacilityDoctorAppointmentCards<
    T extends {
        /**
         * Represents status.
         * @type {DoctorAppointmentStatus}
         * @example
         * status: undefined
         */
        status: DoctorAppointmentStatus;
        /**
         * Represents doctor Id.
         * @type {number}
         * @example
         * doctorId: undefined
         */
        doctorId: number;
    },
>(appointments: T[], statusFilter: DoctorAppointmentFilter, doctorId: string): T[] {
    return filterDoctorAppointmentCards(appointments, statusFilter).filter(
        (appointment) => doctorId === 'all' || String(appointment.doctorId) === doctorId,
    );
}
