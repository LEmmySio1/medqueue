/**
 * Normalizes the optional complaint captured while scheduling an appointment.
 *
 * @example appointmentComplaint('Persistent headache') // 'Persistent headache'
 */
export function appointmentComplaint(value: unknown): string | null | undefined {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') return undefined;

    const complaint = value.trim();
    return complaint.length <= 2000 ? complaint || null : undefined;
}
