import { formatDisplayDate } from './dateTime';

/** Builds a generic calendar event for a visit scheduled in Philippine time. @example appointmentCalendar('2026-11-11', '09:00', 30, 'fixture', new Date()) */
export function appointmentCalendar(
    date: string,
    time: string,
    duration: number,
    id: string,
    now: Date,
): string | null {
    if (
        formatDisplayDate(date, '') !== date ||
        !date ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(time) ||
        !/^[a-zA-Z0-9-]+$/.test(id)
    )
        return null;
    const clock = time.length === 5 ? `${time}:00` : time.slice(0, 8);
    const start = new Date(`${date}T${clock}+08:00`);
    const timestamp = (value: Date) => value.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const end =
        Number.isSafeInteger(duration) && duration > 0 && duration <= 1440
            ? new Date(start.getTime() + duration * 60_000)
            : null;
    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//MedQueue Flow//Appointments//EN',
        'BEGIN:VEVENT',
        `UID:${id}@medqueue`,
        `DTSTAMP:${timestamp(now)}`,
        `DTSTART:${timestamp(start)}`,
        ...(end ? [`DTEND:${timestamp(end)}`] : []),
        'SUMMARY:Appointment',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ].join('\r\n');
}
