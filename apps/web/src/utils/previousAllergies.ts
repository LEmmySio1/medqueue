import { formatDisplayDate, formatDisplayInstantDate } from './dateTime';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Label for allergy history from an earlier visit. Display only; it is never copied into the form. Accepts a Manila calendar date (YYYY-MM-DD) or an ISO timestamp. @example previousAllergiesLabel({ recordedAt: '2026-01-02' }) */
export function previousAllergiesLabel(previous: { recordedAt: string }): string {
    const fallback = 'an earlier visit';
    const date = DATE_ONLY.test(previous.recordedAt)
        ? formatDisplayDate(previous.recordedAt, fallback)
        : formatDisplayInstantDate(previous.recordedAt, fallback);
    return `Previously recorded on ${date}`;
}
