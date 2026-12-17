/**
 * Declares browser-build environment variables exposed by Vite to the MedQueue web application.
 *
 * @example
 * const apiUrl = import.meta.env.VITE_API_URL;
 */
/// <reference types="vite/client" />

declare module '*.css';
interface ImportMetaEnv {
    readonly VITE_API_URL?: string;
    readonly VITE_PORT?: string;
    readonly VITE_APP_NAME?: string;
    readonly VITE_TIMEZONE?: string;
    readonly VITE_LOGOUT_DELAY_MS?: string;
    readonly VITE_PATIENT_SEARCH_MIN_LENGTH?: string;
    readonly VITE_ENABLE_SERVICE_WORKER?: string;
}
