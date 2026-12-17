export type SlotCalculation = { minutes: number; capacity: number; unusedMinutes: number; starts: string[] };
/** Calculates whole-minute appointments inside one same-day block. @example calculateAppointmentSlots('09:00','12:00','duration',30) */
export function calculateAppointmentSlots(
    start: string,
    end: string,
    mode: 'duration' | 'capacity',
    value: number,
): SlotCalculation | undefined {
    if (mode !== 'duration' && mode !== 'capacity') return undefined;
    const valid = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!valid.test(start) || !valid.test(end) || !Number.isInteger(value) || value < 1) return undefined;
    const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const first = minute(start),
        total = minute(end) - first;
    if (total <= 0) return undefined;
    const minutes = mode === 'capacity' ? Math.floor(total / value) : value;
    if (minutes < 1 || minutes > total) return undefined;
    const capacity = mode === 'capacity' ? value : Math.floor(total / minutes);
    const starts = Array.from({ length: capacity }, (_, index) => {
        const m = first + index * minutes;
        return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    });
    return { minutes, capacity, unusedMinutes: total - minutes * capacity, starts };
}

/** Bounds interactive booking to the rolling published year in the Philippine calendar. @example appointmentBookingWindow().to */
export function appointmentBookingWindow(now = new Date()) {
    const from = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
    const last = new Date(from + 'T00:00:00Z');
    last.setUTCDate(last.getUTCDate() + 366);
    return { from, to: last.toISOString().slice(0, 10) };
}
