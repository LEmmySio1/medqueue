export type HeavyLoadAppointmentStatus = 'pending' | 'confirmed' | 'ongoing' | 'completed' | 'cancelled' | 'referred';

/** Cycles assignment targets so each operator batch continues the same facility distribution. */
export function facilityIdForOperator(facilityIds: readonly number[], operatorIndex: number): number {
    if (facilityIds.length === 0) throw new Error('At least one facility is required for operator assignment.');
    return facilityIds[operatorIndex % facilityIds.length];
}

/** Keeps the synthetic clinical-intake records aligned with active and completed workflows. */
export function shouldSeedVitals(status: HeavyLoadAppointmentStatus | null): boolean {
    return status === 'ongoing' || status === 'completed';
}
