/** Validates the required reason for cancelling a confirmed doctor appointment. @example doctorCancellationReason('  Clinic closure  ') */
export function doctorCancellationReason(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const reason = value.trim();
    return reason && reason.length <= 500 ? reason : null;
}
