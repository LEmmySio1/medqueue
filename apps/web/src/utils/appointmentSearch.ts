import { formatDisplayDate, formatDisplayTime } from './dateTime';

/** Searches appointments by reference, name, facility, date, or time. @example filterAppointmentSearch(cards, '9:00 AM') */
export function filterAppointmentSearch<
    T extends {
        referenceCode: string | null;
        appointmentDate: string;
        appointmentTime: string | null;
        facilityName?: string | null;
        patientName?: string;
        patientFirstName?: string;
        patientLastName?: string;
    },
>(appointments: T[], search: string, doctorName?: (appointment: T) => string): T[] {
    const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
    const query = normalize(search);
    if (!query) return appointments;
    return appointments.filter((appointment) => {
        const patient =
            appointment.patientName ?? `${appointment.patientFirstName ?? ''} ${appointment.patientLastName ?? ''}`;
        const doctor = doctorName?.(appointment) ?? '';
        const date = formatDisplayDate(appointment.appointmentDate, '');
        const time = formatDisplayTime(appointment.appointmentTime, '');
        return (
            [appointment.referenceCode ?? '', patient, doctor, appointment.facilityName ?? '', date].some((value) =>
                normalize(value).includes(query),
            ) ||
            normalize(time).startsWith(query) ||
            !!appointment.appointmentTime?.startsWith(query)
        );
    });
}

/** Orders patient history by the selected field and direction. */
export function comparePatientVisits(left: HistoryVisit, right: HistoryVisit, order: string) {
    const leftSchedule = `${left.appointmentDate}T${left.appointmentTime ?? '00:00:00'}`;
    const rightSchedule = `${right.appointmentDate}T${right.appointmentTime ?? '00:00:00'}`;
    const comparison = order.startsWith('doctor')
        ? (left.doctorLastName + ' ' + left.doctorFirstName).localeCompare(
              right.doctorLastName + ' ' + right.doctorFirstName,
          )
        : order.startsWith('updated')
          ? Date.parse(left.updatedAt ?? '1970-01-01') - Date.parse(right.updatedAt ?? '1970-01-01')
          : leftSchedule.localeCompare(rightSchedule);
    return order.endsWith('desc') ? -comparison : comparison;
}
type HistoryVisit = {
    appointmentDate: string;
    appointmentTime: string | null;
    doctorFirstName: string;
    doctorLastName: string;
    updatedAt: string | null;
};
