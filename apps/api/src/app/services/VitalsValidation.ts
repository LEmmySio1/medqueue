/** Plausibility limits only reject impossible entries; clinical alert thresholds are a separate, unreviewed decision. */
export const VITALS_LIMITS = {
    heartRate: { min: 1, max: 300 },
    bloodOxygenLevel: { min: 0, max: 100 },
    temperature: { min: 20, max: 45 },
    weight: { min: 0.1, max: 700 },
} as const;

export type VitalsValues = {
    heartRate: number | null;
    bloodOxygenLevel: number | null;
    temperature: number | null;
    weight: number | null;
};

const blank = (value: unknown): boolean => value === '' || value === null || value === undefined;

function bounded(value: unknown, limit: { min: number; max: number }, integer: boolean): number | null | undefined {
    if (blank(value)) return null;
    if (typeof value !== 'number' && typeof value !== 'string') return undefined;
    if (typeof value === 'string' && value.trim() === '') return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || (integer && !Number.isInteger(parsed))) return undefined;
    return parsed >= limit.min && parsed <= limit.max ? parsed : undefined;
}

/** Returns validated numeric vitals (null when blank) or undefined when any value is impossible or non-numeric. */
export function validateVitals(body: Record<string, unknown>): VitalsValues | undefined {
    const heartRate = bounded(body.heartRate, VITALS_LIMITS.heartRate, true);
    const bloodOxygenLevel = bounded(body.bloodOxygenLevel, VITALS_LIMITS.bloodOxygenLevel, true);
    const temperature = bounded(body.temperature, VITALS_LIMITS.temperature, false);
    const weight = bounded(body.weight, VITALS_LIMITS.weight, false);
    if ([heartRate, bloodOxygenLevel, temperature, weight].some((value) => value === undefined)) return undefined;
    return {
        heartRate: heartRate as number | null,
        bloodOxygenLevel: bloodOxygenLevel as number | null,
        temperature: temperature as number | null,
        weight: weight as number | null,
    };
}
