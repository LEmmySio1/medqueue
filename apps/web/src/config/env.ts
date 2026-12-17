/** Public Vite configuration consumed by the dashboard browser bundle. */
const numberFromEnv = (value: string | undefined, fallback: number) => {
    /**
     * Stores parsed for the current module operation.
     * @type {number}
     * @example
     * const parsed = value;
     */

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

/** Returns a valid browser timezone, falling back to Asia/Manila when an environment value is absent or invalid. */
const timeZoneFromEnv = (value: string | undefined, fallback = 'Asia/Manila') => {
    const timeZone = value?.trim() || fallback;

    try {
        new Intl.DateTimeFormat('en-US', { timeZone });
        return timeZone;
    } catch {
        return fallback;
    }
};

/**
 * Stores env for the current module operation.
 * @type {{ apiUrl: string; appName: string; timeZone: string; logoutDelayMs: number; patientSearchMinLength: number; }}
 * @example
 * const env = value;
 */

export const env = {
    apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3711/api',
    appName: import.meta.env.VITE_APP_NAME ?? 'MedQueue Flow',
    timeZone: timeZoneFromEnv(import.meta.env.VITE_TIMEZONE),
    logoutDelayMs: numberFromEnv(import.meta.env.VITE_LOGOUT_DELAY_MS, 1200),
    patientSearchMinLength: numberFromEnv(import.meta.env.VITE_PATIENT_SEARCH_MIN_LENGTH, 3),
};
