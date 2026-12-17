import type { SkippedDutyReport } from './utils/skippedDuty';
import { env } from './config/env';
import { isAuthorizationFailureStatus, isSafeAuthReturnPath } from './utils/authRedirect';

/**
 * Stores base Url for the current module operation.
 * @type {string}
 * @example
 * const baseUrl = value;
 */

const baseUrl = env.apiUrl;

/** Loads root-only account presence and resource usage. @example loadSystemStatus(token) */
export const loadSystemStatus = (token: string | undefined, signal?: AbortSignal) =>
    request<{
        data: {
            databaseBytes: number;
            activeUsers: number;
            byRole: Record<string, number>;
            ramUsedBytes: number;
            diskUsedBytes: number;
            presenceWindowMinutes: number;
        };
    }>('/root/system-status', { token, signal, cache: 'no-store' });

/** Loads root-only release information. @example loadDeploymentStatus(token) */
export const loadDeploymentStatus = (token: string | undefined, signal?: AbortSignal) =>
    request<{
        data: {
            currentVersion: string | null;
            targetVersion: string | null;
            currentReleaseVersion?: string | null;
            targetReleaseVersion?: string | null;
            state: 'up-to-date' | 'deploying' | 'pending' | 'failed' | 'unavailable';
        };
    }>('/root/system-status/deployment', { token, signal, cache: 'no-store' });

/** A referral inbox entry, without clinical details. @example const rows: ReferralSummary[] = []; */
export type ReferralSummary = {
    facility_id: number;
    destination_facility_id: number;
    destination_appointment_id: string | null;
    receiver_doctor_id: number;
    sourceFacility: string;
    destinationFacility: string;
    id: string;
    appointment_id: string;
    status: string;
    sender: string;
    receiver: string;
    patient: string;
    patient_accepted_at: string | null;
    doctor_accepted_at: string | null;
    transferred_at: string | null;
    created_at: string;
    isReceiver: boolean;
    isSender: boolean;
};
/** Participant-only referral disclosure. @example const record: ReferralDetail | null = null; */
export type ReferralDetail = {
    source_date: string | null;
    source_time: string | null;
    facility_id: number;
    destination_facility_id: number;
    destination_appointment_id: string | null;
    receiver_doctor_id: number;
    id: string;
    appointment_id: string;
    status: string;
    symptoms: string;
    medications: string;
    history_summary: string;
    snapshot: Record<string, unknown>;
    files: { id: string; name: string }[];
    archivedOutcomes: { author_doctor_id: number; outcome: Record<string, unknown>; archived_at: string }[];
};
/** Retrieves a participant's referral inbox. @example loadReferrals(token, 1); */
export const loadReferrals = (
    token: string,
    facilityId?: string,
    signal?: AbortSignal,
    appointmentId?: string,
    page = 1,
) =>
    request<{ data: ReferralSummary[] }>(
        `/referrals?${new URLSearchParams({ page: String(page), ...(facilityId ? { facilityId } : {}), ...(appointmentId ? { appointmentId } : {}) })}`,
        { token, signal },
    );
/** Retrieves authorized referral details. @example loadReferral(token, id); */
export const loadReferral = (token: string, id: string) =>
    request<{ data: ReferralDetail }>(`/referrals/${id}`, { token });
/** Retrieves eligible visits and same-facility doctors. @example referralOptions(token, '1'); */
export const referralOptions = (
    token: string,
    facilityId: string,
    signal?: AbortSignal,
    destinationFacilityId?: string,
    search?: string,
) =>
    request<{
        data: {
            facilities: { id: number; name: string }[];
            doctors: { id: number; name: string; specialization: string }[];
            visits: { id: string; name: string; reference_code: string; status: string }[];
        };
    }>(
        `/referrals/options?${new URLSearchParams({ facilityId, ...(search ? { search } : {}), ...(destinationFacilityId ? { destinationFacilityId } : {}) })}`,
        { token, signal },
    );
/** Sends a validated referral to a different doctor. @example createReferral(token, payload); */
export const createReferral = (token: string, body: unknown) => request('/referrals', { token, method: 'POST', body });

/** Books a facility appointment or same-day walk-in. @example createStaffAppointment(token, booking) */
export function createStaffAppointment(
    token: string,
    booking: {
        facilityId: number;
        doctorId: number;
        appointmentDate: string;
        appointmentTime: string;
        patientComplaints: string;
        isFollowup: boolean;
        walkIn: boolean;
    } & (
        | { patientUserId: number }
        | { walkInPatient: { dateOfBirth: string } & ({ email: string } | { firstName: string; lastName: string }) }
    ),
) {
    return request<{ message: string; data: { referenceCode: string; facilityName?: string } }>('/admin/appointments', {
        method: 'POST',
        token,
        body: booking,
    });
}

export type AppointmentVitals = {
    hasRecordedVitals: boolean;
    heartRate: number | null;
    bloodPressure: string | null;
    bloodOxygenLevel: number | null;
    temperature: number | null;
    weight: number | null;
    bloodGlucose: number | string | null;
    allergies: string | null;
    /** Display-only history from earlier visits at this facility; never copied into the form. */
    previousAllergies?: { text: string; recordedAt: string } | null;
};

/** Saves clinical measurements for an authorized visit. @example saveAppointmentVitals('doctor', 12, 1, token, values) */
export function saveAppointmentVitals(
    workspace: 'doctor' | 'nursing',
    appointmentId: number | string,
    facilityId: number,
    token: string,
    values: Record<string, FormDataEntryValue>,
) {
    return request<{ data: AppointmentVitals | null; message: string }>(
        `/${workspace}/appointments/${appointmentId}/vitals`,
        { method: 'PUT', token, body: { ...values, facilityId } },
    );
}
/** Records a named participant's referral decision. @example decideReferral(token, id, 'accept'); */
export const decideReferral = (token: string, id: string, action: 'accept' | 'decline' | 'cancel') =>
    request(`/referrals/${id}/respond`, { token, method: 'POST', body: { action } });
/** Downloads an attachment through referral participant authorization. @example referralDocument(token, id, fileId); */
export const referralDocument = (token: string, id: string, fileId: string) =>
    downloadPdf(`/referrals/${id}/files/${fileId}`, token);
/** Decoded dashboard session claims used by authenticated views. */
export type Session = {
    /**
     * Represents token.
     * @type {string}
     * @example
     * token: undefined
     */
    token: string;
    /**
     * Represents role.
     * @type {string}
     * @example
     * role: undefined
     */
    role: string;
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */
    name: string;
    /**
     * Represents email.
     * @type {string}
     * @example
     * email: undefined
     */
    email: string;
    profileCompleted: boolean;
    facilityAssigned: boolean;
};
export class ApiRequestError extends Error {
    constructor(
        message: string,
        public readonly data: unknown = null,
        public readonly status = 0,
        /** Seconds from a Retry-After header (rate limits), when the server sent one. */
        public readonly retryAfterSeconds: number | null = null,
    ) {
        super(message);
        this.name = 'ApiRequestError';
    }
}

/**
 * Stores key for the current module operation.
 * @type {"medqueue_dashboard_session"}
 * @example
 * const key = value;
 */

const key = 'medqueue_dashboard_session';
const profileCompletionKey = 'medqueue_patient_profile_completed';

/**
 * Stores return Path Key for the current module operation.
 * @type {"medqueue_dashboard_return_path"}
 * @example
 * const returnPathKey = value;
 */

const returnPathKey = 'medqueue_dashboard_return_path';

const sessionExpiredKey = 'medqueue_dashboard_session_expired';
let refreshTimer: number | undefined;
let refreshInFlight: Promise<Session | null> | undefined;

let accessToken: string | null = null;
localStorage.removeItem(key);

export type PortalTheme = 'light' | 'dark';

/** Applies the selected account theme to the whole portal document. */
export const applyPortalTheme = (theme: PortalTheme) => {
    const root = document.documentElement;
    root.dataset.requestedTheme = theme;
    const activeTheme = root.dataset.portalScope === 'public' ? 'light' : theme;
    root.dataset.theme = activeTheme;
    document.dispatchEvent(new CustomEvent<PortalTheme>('medqueue-theme-change', { detail: activeTheme }));
};

/** Keeps public routes on the light clinical theme without discarding a signed-in user's portal preference. */
export const setPublicPortalTheme = (isPublic: boolean) => {
    const root = document.documentElement;
    if (isPublic) root.dataset.portalScope = 'public';
    else delete root.dataset.portalScope;

    const theme = isPublic ? 'light' : root.dataset.requestedTheme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = theme;
    document.dispatchEvent(new CustomEvent<PortalTheme>('medqueue-theme-change', { detail: theme }));
};

/** Loads the signed-in user's server-backed theme preference. */
export const loadPortalTheme = async (token: string): Promise<PortalTheme> => {
    const result = await request<{ data: { theme?: PortalTheme } }>('/account/theme', { token });
    const theme = result.data.theme === 'dark' ? 'dark' : 'light';
    applyPortalTheme(theme);
    return theme;
};

/**
 * Performs the decode operation.
 * @param token - string, used as input for token.
 * @returns (token: string) => Session, the result of the operation.
 * @example
 * decode()
 */

const decode = (token: string): Session => {
    /**
     * Stores payload for the current module operation.
     * @type {any}
     * @example
     * const payload = value;
     */

    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return {
        token,
        role: payload.role,
        name: `${payload.first_name} ${payload.last_name}`,
        email: payload.email,
        profileCompleted: payload.profile_completed !== false,
        facilityAssigned: payload.facility_assigned !== false,
    };
};
/** Reads and validates the current browser session, clearing expired tokens. @example const current = session(); */
export const session = () => {
    /**
     * Stores token for the current module operation.
     * @type {string | null}
     * @example
     * const token = value;
     */

    const token = accessToken;
    try {
        /**
         * Stores current for the current module operation.
         * @type {Session | null}
         * @example
         * const current = value;
         */

        const current = token ? decode(token) : null;

        /**
         * Stores payload for the current module operation.
         * @type {{ exp?: number; } | null}
         * @example
         * const payload = value;
         */

        const payload = token
            ? (JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
                  /**
                   * Represents exp.
                   * @type {number | undefined}
                   * @example
                   * exp: undefined
                   */
                  exp?: number;
              })
            : null;
        if (current && payload?.exp && payload.exp <= Math.floor(Date.now() / 1000)) {
            return null;
        }
        return current;
    } catch {
        return null;
    }
};

/** Exchanges the server-managed HttpOnly refresh cookie for a newly signed access token. */
export const refreshSession = (): Promise<Session | null> => {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
    })
        .then(async (response) => {
            const result = (await response.json().catch(() => null)) as { data?: unknown; error?: boolean } | null;
            if (!response.ok || result?.error || typeof result?.data !== 'string') return null;
            accessToken = result.data;
            sessionStorage.removeItem(sessionExpiredKey);
            return decode(result.data);
        })
        .catch(() => null)
        .finally(() => {
            refreshInFlight = undefined;
        });
    return refreshInFlight;
};

/** Restores the session from the refresh cookie before rendering protected routes. */
export const restoreSession = async () => {
    const current = session();
    if (current) return current;
    return refreshSession();
};

/** Renews the short-lived access token one minute before expiry while the browser remains open. */
export const startSessionRefresh = (current: Session) => {
    window.clearTimeout(refreshTimer);
    const payload = JSON.parse(atob(current.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
        exp?: number;
    };
    const delay = payload.exp ? Math.max(30_000, payload.exp * 1000 - Date.now() - 60_000) : 60 * 60 * 1000;
    refreshTimer = window.setTimeout(() => {
        void refreshSession().then((next) => {
            if (next) startSessionRefresh(next);
            else handleAuthorizationFailure();
        });
    }, delay);
};

/** Records completion immediately after the required first-login profile save. */
export const markPatientProfileCompleted = () => sessionStorage.setItem(profileCompletionKey, 'true');

/** Returns whether a signed-in patient has completed the one-time profile requirement. */
export const hasCompletedPatientProfile = () => {
    const current = session();
    return (
        current?.role.toLowerCase() !== 'patient' ||
        current.profileCompleted ||
        sessionStorage.getItem(profileCompletionKey) === 'true'
    );
};
/** Returns the remaining JWT lifetime in minutes for the default idle policy. */
export const sessionLifetimeMinutes = () => {
    /**
     * Stores token for the current module operation.
     * @type {string | null}
     * @example
     * const token = value;
     */

    const token = accessToken;
    if (!token) return 120;
    try {
        /**
         * Stores payload for the current module operation.
         * @type {{ exp?: number; }}
         * @example
         * const payload = value;
         */

        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
            /**
             * Represents exp.
             * @type {number | undefined}
             * @example
             * exp: undefined
             */
            exp?: number;
        };
        return payload.exp ? Math.max(1, Math.ceil((payload.exp * 1000 - Date.now()) / 60000)) : 120;
    } catch {
        return 120;
    }
};

/**
 * Performs the consume Return Path operation.
 * @returns () => string | null, the result of the operation.
 * @example
 * consumeReturnPath()
 */

export const consumeReturnPath = () => {
    /**
     * Stores path for the current module operation.
     * @type {string | null}
     * @example
     * const path = value;
     */

    const path = sessionStorage.getItem(returnPathKey);
    sessionStorage.removeItem(returnPathKey);
    return isSafeAuthReturnPath(path) ? path : null;
};

/** Saves the current same-origin protected destination for a later successful sign-in. */
export const saveReturnPath = () => {
    const path = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (isSafeAuthReturnPath(path)) {
        sessionStorage.setItem(returnPathKey, path);
    }
};

/** Returns whether the current redirect was caused by session expiry and clears that one-time marker. */
export const consumeSessionExpired = () => {
    const expired = sessionStorage.getItem(sessionExpiredKey) === 'true';
    sessionStorage.removeItem(sessionExpiredKey);
    return expired;
};

/**
 * Performs the handle Session Expired operation.
 * @returns () => void, the result of the operation.
 * @example
 * handleSessionExpired()
 */

export const handleSessionExpired = () => {
    saveReturnPath();
    accessToken = null;
    sessionStorage.removeItem(profileCompletionKey);
    sessionStorage.removeItem('medqueue_active_facility');
    sessionStorage.setItem(sessionExpiredKey, 'true');
};

/** Clears an invalid authenticated session and reloads sign-in with the current protected destination preserved. */
export const handleAuthorizationFailure = () => {
    handleSessionExpired();
    window.location.replace('/login');
};
/** Authenticates a user and stores the returned JWT for dashboard requests. @example await signIn(email, password); */
export const signIn = async (email: string, password: string, remember = false) => {
    /**
     * Stores result for the current module operation.
     * @type {{ data: string; }}
     * @example
     * const result = value;
     */

    const result = await request<{
        /**
         * Represents data.
         * @type {string}
         * @example
         * data: undefined
         */
        data: string;
    }>('/auth/login', { method: 'POST', body: { email, password, remember } });
    accessToken = result.data;
    sessionStorage.removeItem(profileCompletionKey);
    sessionStorage.removeItem(sessionExpiredKey);
    const current = decode(result.data);
    startSessionRefresh(current);
    try {
        await loadPortalTheme(current.token);
    } catch {
        applyPortalTheme('light');
    }
    return current;
};

/**
 * Performs the sign Out operation.
 * @returns () => Promise<void>, the result of the operation.
 * @example
 * signOut()
 */

export const signOut = async () => {
    /**
     * Stores current for the current module operation.
     * @type {Session | null}
     * @example
     * const current = value;
     */

    try {
        window.clearTimeout(refreshTimer);
        await refreshInFlight;
        const token = accessToken;
        await request('/auth/logout', { method: 'POST', ...(token ? { token } : {}) });
    } catch {
        // Logout remains a local token-disposal operation when the confirmation request is unavailable.
    } finally {
        window.clearTimeout(refreshTimer);
        accessToken = null;
        sessionStorage.removeItem(profileCompletionKey);
        sessionStorage.removeItem('medqueue_active_facility');
        window.location.replace('/');
    }
};
/** Sends a typed dashboard API request and handles expired sessions consistently. @example const data = await request<Response>('/admin/items', { token }); */
export async function request<T = unknown>(
    path: string,
    options: {
        /**
         * Represents method.
         * @type {string | undefined}
         * @example
         * method: undefined
         */
        method?: string;
        /**
         * Represents body.
         * @type {unknown}
         * @example
         * body: undefined
         */
        body?: unknown;
        /**
         * Represents token.
         * @type {string | undefined}
         * @example
         * token: undefined
         */
        token?: string;
        /**
         * Represents signal.
         * @type {AbortSignal | undefined}
         * @example
         * signal: undefined
         */
        signal?: AbortSignal;
        cache?: RequestCache;
    } = {},
): Promise<T> {
    /**
     * Stores response for the current module operation.
     * @type {Response}
     * @example
     * const response = value;
     */

    const send = (token = options.token) =>
        fetch(`${baseUrl}${path}`, {
            method: options.method ?? 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: options.body ? JSON.stringify(options.body) : undefined,
            signal: options.signal,
            cache: options.cache,
            credentials: 'include',
        });
    let response = await send();

    /**
     * Stores result for the current module operation.
     * @type {any}
     * @example
     * const result = value;
     */

    if (options.token && isAuthorizationFailureStatus(response.status)) {
        const refreshed = await refreshSession();
        if (refreshed) {
            startSessionRefresh(refreshed);
            response = await send(refreshed.token);
        }
        if (isAuthorizationFailureStatus(response.status)) {
            handleAuthorizationFailure();
            throw new Error('Your session has expired. Please sign in again.');
        }
    }
    const result = await response.json().catch(() => ({ error: true, message: 'Unexpected server response.' }));
    if (!response.ok || result.error) {
        const retryAfter = Number(response.headers.get('Retry-After'));
        throw new ApiRequestError(
            result.message ?? 'Request failed.',
            result.data ?? null,
            response.status,
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : null,
        );
    }
    return result as T;
}

/** Downloads an authenticated private PDF without exposing its URL to the public. */
export async function downloadPdf(path: string, token: string, body?: unknown): Promise<Blob> {
    const response = await fetch(`${baseUrl}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
        ...(body === undefined
            ? {}
            : {
                  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify(body),
              }),
    });
    if (isAuthorizationFailureStatus(response.status)) {
        handleAuthorizationFailure();
        throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new ApiRequestError(result.message ?? 'Report download failed.', result.data ?? null, response.status);
    }
    return response.blob();
}

/** Uploads a single cropped avatar image without treating the multipart body as JSON. */
export async function uploadAvatar(
    file: File,
    token: string,
): Promise<{
    /**
     * Represents data.
     * @type {{ avatarUrl: string; }}
     * @example
     * data: undefined
     */
    data: {
        /**
         * Represents avatar Url.
         * @type {string}
         * @example
         * avatarUrl: undefined
         */
        avatarUrl: string;
    };
}> {
    /**
     * Stores body for the current module operation.
     * @type {FormData}
     * @example
     * const body = value;
     */

    const body = new FormData();
    body.append('avatar', file);

    /**
     * Stores response for the current module operation.
     * @type {Response}
     * @example
     * const response = value;
     */

    const response = await fetch(`${baseUrl}/account/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
    });

    /**
     * Stores result for the current module operation.
     * @type {{ message?: string; error?: boolean; data?: { avatarUrl: string; }; }}
     * @example
     * const result = value;
     */

    const result = (await response.json()) as {
        /**
         * Represents message.
         * @type {string | undefined}
         * @example
         * message: undefined
         */
        message?: string;
        /**
         * Represents error.
         * @type {boolean | undefined}
         * @example
         * error: undefined
         */
        error?: boolean;
        /**
         * Represents data.
         * @type {{ avatarUrl: string; } | undefined}
         * @example
         * data: undefined
         */
        data?: {
            /**
             * Represents avatar Url.
             * @type {string}
             * @example
             * avatarUrl: undefined
             */
            avatarUrl: string;
        };
    };
    if (isAuthorizationFailureStatus(response.status)) {
        handleAuthorizationFailure();
        throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok || result.error || !result.data)
        throw new ApiRequestError(result.message ?? 'Avatar upload failed.', null, response.status);
    return { data: result.data };
}

/** Uploads a user-managed file without assigning an incorrect JSON content type to multipart data. */
export async function uploadManagedFile(
    file: File,
    token: string,
    accessType: 'public' | 'private',
    templateAsset = false,
): Promise<{ data: { id: string; originalFilename: string; accessType: 'public' | 'private' } }> {
    const body = new FormData();
    body.append('file', file);
    body.append('accessType', accessType);
    if (templateAsset) body.append('templateAsset', 'true');
    const response = await fetch(`${baseUrl}/files`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
    });
    const result = (await response.json()) as {
        message?: string;
        error?: boolean;
        data?: { id: string; originalFilename: string; accessType: 'public' | 'private' };
    };
    if (isAuthorizationFailureStatus(response.status)) {
        handleAuthorizationFailure();
        throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok || result.error || !result.data)
        throw new ApiRequestError(result.message ?? 'File upload failed.', null, response.status);
    return { data: result.data };
}

/** Returns the public delivery URL for an asset intentionally uploaded for template rendering. */
export function templateAssetUrl(id: string): string {
    return `${baseUrl}/template-assets/${encodeURIComponent(id)}`;
}

/** Uploads a public announcement image or PDF to the announcement-only asset store. */
export async function uploadAnnouncementAsset(
    file: File,
    token: string,
): Promise<{ data: { originalFilename: string; mimeType: string; url: string } }> {
    const body = new FormData();
    body.append('file', file);
    const response = await fetch(`${baseUrl}/announcements/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
    });
    const result = (await response.json()) as {
        message?: string;
        error?: boolean;
        data?: { originalFilename: string; mimeType: string; url: string };
    };
    if (isAuthorizationFailureStatus(response.status)) {
        handleAuthorizationFailure();
        throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok || result.error || !result.data)
        throw new ApiRequestError(result.message ?? 'Announcement asset upload failed.', null, response.status);
    // Keep the server's relative /api/announcement-assets/ path: stored content must hold exactly that form.
    return { data: result.data };
}

/** Downloads a managed file through the authenticated API without exposing its storage location. */
export async function downloadManagedFile(id: string, token: string, deleted = false): Promise<Blob> {
    const endpoint = deleted
        ? `/root/files/${encodeURIComponent(id)}/download`
        : `/files/${encodeURIComponent(id)}/download`;
    const response = await fetch(`${baseUrl}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (isAuthorizationFailureStatus(response.status)) {
        handleAuthorizationFailure();
        throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new ApiRequestError(result.message ?? 'File download failed.', null, response.status);
    }
    return response.blob();
}

/** Fetches a private avatar with the active access token and returns a browser-safe object URL. */
export async function fetchAvatar(avatarUrl: string, token: string, size = 128): Promise<string> {
    /**
     * Stores response for the current module operation.
     * @type {Response}
     * @example
     * const response = value;
     */

    const response = await fetch(`${baseUrl.replace(/\/api$/, '')}${avatarUrl}?size=${size}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (isAuthorizationFailureStatus(response.status)) {
        handleAuthorizationFailure();
        throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok) throw new Error('Avatar unavailable.');
    return URL.createObjectURL(await response.blob());
}

export type AffectedScheduleVisit = {
    id: number;
    reference: string;
    time: string;
    status: string;
    patientName?: string;
};

/** Lists active bookings for one managed session. @example loadAffectedScheduleVisits(token, 1, 2) */
export function loadAffectedScheduleVisits(
    token: string,
    facilityId: number,
    scheduleId: number,
    signal?: AbortSignal,
) {
    return request<{ data: AffectedScheduleVisit[] }>(
        `/admin/schedules/${scheduleId}/affected-appointments?facilityId=${facilityId}`,
        { token, signal },
    );
}

/** Changes booking availability for one occurrence. @example setScheduleOccurrenceClosed(token, 1, 2, false) */
export function setScheduleOccurrenceClosed(token: string, facilityId: number, scheduleId: number, closed: boolean) {
    return request(`/admin/schedules/${scheduleId}/${closed ? 'close' : 'reopen'}`, {
        method: 'POST',
        token,
        body: { facilityId },
    });
}

/** Confirms a facility visit with optional patient-facing instructions. @example confirmFacilityVisit(token, 1, 2, 'Room 101') */
export function confirmFacilityVisit(
    token: string,
    appointmentId: number,
    facilityId: number,
    visitInstructions: string,
) {
    return request<{ message: string }>(`/admin/appointments/${appointmentId}/confirm`, {
        method: 'POST',
        token,
        body: { facilityId, visitInstructions },
    });
}

export type DoctorDutyPreset = {
    pairedNurseUserId?: number | null;
    bookedVisits?: number;
    id: number;
    doctorId: number;
    doctor: string;
    startsOn: string;
    weekdays: number[];
    blocks: { timeIn: string; timeOut: string; appointmentMinutes?: number; maxSlot?: number }[];
    maxSlot: number;
};
/** Lists ongoing weekly duty at the authorized facility. @example loadDoctorDutyPresets(token,facilityId) */
export function loadDoctorDutyPresets(token: string, facilityId: string, signal?: AbortSignal) {
    return request<{ data: DoctorDutyPreset[] }>(`/admin/schedule-presets?facilityId=${facilityId}`, { token, signal });
}
/** Saves one-off availability or a weekly duty preset. @example saveDoctorDuty(token,body) */
export function saveDoctorDuty(token: string, body: Record<string, unknown>, presetId?: number) {
    return request<{ message: string; data?: SkippedDutyReport } & SkippedDutyReport>(
        presetId ? `/admin/schedule-presets/${presetId}` : '/admin/schedules',
        {
            method: presetId ? 'PATCH' : 'POST',
            token,
            body,
        },
    );
}
/** Stops future unbooked sessions without removing clinical history. @example stopDoctorDuty(token,facilityId,presetId) */
export function stopDoctorDuty(token: string, facilityId: string, presetId: number) {
    return request<{ message: string }>(`/admin/schedule-presets/${presetId}`, {
        method: 'DELETE',
        token,
        body: { facilityId: Number(facilityId) },
    });
}

export type RelocationVisit = {
    hasPendingReferral: boolean;
    id: number;
    facilityId: number;
    doctorId: number;
    date: string;
    time: string;
    status: string;
    reference: string;
    patient: string;
    doctor: string;
    facility: string;
};
export type RelocationProposal = {
    hasPendingReferral: boolean;
    id: string;
    appointment_id: string;
    date: string;
    time: string;
    sourceDate: string;
    sourceTime: string | null;
    source_status: string;
    reason: string;
    note: string;
    status: string;
    patient: string;
    doctor: string;
    facility: string;
    reference: string;
    patient_accepted_at: string | null;
    doctor_accepted_at: string | null;
    replacement_appointment_id: string | null;
    replacementReference: string | null;
    isPatient: boolean;
    isDoctor: boolean;
    isCreator: boolean;
};
/** Loads appointment change proposals for the current participant. @example loadAppointmentChangeProposals(token) */
export const loadAppointmentChangeProposals = (token: string, facilityId?: string, signal?: AbortSignal) =>
    request<{ data: RelocationProposal[] }>(
        '/appointment-changes' + (facilityId ? '?facilityId=' + encodeURIComponent(facilityId) : ''),
        { token, signal },
    );

/** Loads a bounded preview of pending and confirmed visits with scheduling fields only. @example loadUpcomingPatientVisits(token) */
export const loadUpcomingPatientVisits = (token: string, signal?: AbortSignal) =>
    request<{
        data: Array<{
            id: string;
            status: 'pending' | 'confirmed';
            referenceCode: string | null;
            appointmentDate: string;
            appointmentTime: string | null;
            facilityName: string;
        }>;
    }>('/appointments/mine?view=upcoming', { token, signal });

/** Loads authorized visits and appointment change proposals. @example loadAppointmentChanges(token,facilityId) */
export async function loadAppointmentChanges(
    token: string,
    facilityId?: string,
    signal?: AbortSignal,
    appointmentId?: string,
) {
    const query = facilityId ? '?facilityId=' + encodeURIComponent(facilityId) : '';
    const [visits, proposals] = await Promise.all([
        request<{ data: RelocationVisit[] }>(
            '/appointment-changes/options' +
                query +
                (appointmentId ? (query ? '&' : '?') + 'appointmentId=' + encodeURIComponent(appointmentId) : ''),
            { token, signal },
        ),
        loadAppointmentChangeProposals(token, facilityId, signal),
    ]);
    return { visits: visits.data, proposals: proposals.data };
}
export type BookableAppointment = {
    slotKey: string;
    scheduleId: number;
    doctorId: number;
    scheduledDate: string;
    timeIn: string;
    durationMinutes: number;
};
/** Fetches selectable appointment times for one day. @example loadAppointmentTimes(token,1,'2026-11-02') */
export function loadAppointmentTimes(token: string, facilityId: number, date: string, signal?: AbortSignal) {
    return request<{ data: BookableAppointment[] }>(
        `/directory/availability?slotView=individual&facilityId=${facilityId}&from=${date}&to=${date}`,
        { token, signal },
    );
}
/** Proposes a new time without moving the original visit. @example proposeAppointmentChange(token,body) */
export function proposeAppointmentChange(
    token: string,
    body: { appointmentId: number; date: string; time: string; reason: string; note: string },
) {
    return request('/appointment-changes', { method: 'POST', token, body });
}
/** Records a participant decision; only joint acceptance completes relocation. @example respondAppointmentChange(token,id,'accept') */
export function respondAppointmentChange(token: string, id: string, action: 'accept' | 'decline' | 'cancel') {
    return request<{ data: { status: 'accepted' | 'pending' | 'declined' | 'cancelled' } }>(
        '/appointment-changes/' + id + '/respond',
        {
            method: 'POST',
            token,
            body: { action },
        },
    );
}

/** Cancels through existing role-specific appointment APIs, revoking pending relocation proposals. */
export function cancelAppointmentForChange(
    token: string,
    role: string,
    appointmentId: number,
    facilityId: number,
    reason: string,
) {
    const path =
        role === 'patient'
            ? '/appointments/mine/'
            : role === 'doctor'
              ? '/doctor/appointments/'
              : '/admin/appointments/';
    return request(path + appointmentId + '/cancel', { method: 'POST', token, body: { facilityId, reason } });
}

/** Loads bookable facilities from the signed-in patient's completed visits. @example loadPreviouslyVisitedFacilities(token) */
export const loadPreviouslyVisitedFacilities = (token: string, signal?: AbortSignal) =>
    request<{ data: Array<{ id: number; name: string }> }>('/directory/facilities/visited', { token, signal });

export type NotificationItem = {
    id: string;
    type: string;
    title: string;
    body: string;
    resourceType: string;
    resourceId: string;
    facilityId?: number | null;
    readAt: string | null;
    createdAt: string;
};

/** Loads the signed-in recipient's next page of notifications. @example loadNotificationHistory(token) */
export const loadNotificationHistory = (token: string, signal: AbortSignal, beforeId?: string) =>
    request<{ data: { items: NotificationItem[]; nextBeforeId: string | null } }>(
        `/notifications?${new URLSearchParams({ view: 'all', ...(beforeId && { beforeId }) })}`,
        { token, signal },
    );

export type FacilityRequestStatus = 'open' | 'in_review' | 'resolved' | 'declined';
export type FacilityRequestCategory = 'leave' | 'off_day' | 'schedule_conflict' | 'update' | 'other';
export type FacilityRequestSummary = {
    id: string;
    category: FacilityRequestCategory;
    subject: string;
    status: FacilityRequestStatus;
    startsOn: string | null;
    endsOn: string | null;
    requester: string;
    createdAt: string;
    updatedAt: string;
    latestAdminReply: string | null;
};
export type FacilityRequestDetail = Omit<FacilityRequestSummary, 'latestAdminReply'> & {
    message: string;
    requesterDoctorId: number | null;
    replies: {
        id: string;
        message: string;
        status: FacilityRequestStatus;
        author: string;
        role: string;
        createdAt: string;
    }[];
};
/** Loads a page of private facility requests. @example loadFacilityRequests(token, '1'); */
export const loadFacilityRequests = (
    token: string,
    facilityId: string,
    page = 1,
    signal?: AbortSignal,
    filters: { status?: FacilityRequestStatus | 'active'; category?: FacilityRequestCategory } = {},
) =>
    request<{ data: { items: FacilityRequestSummary[]; hasMore: boolean } }>(
        `/facility-requests?${new URLSearchParams({ facilityId, page: String(page), ...filters })}`,
        { token, signal },
    );
/** Loads an authorized request thread. @example loadFacilityRequest(token, '1', id); */
export const loadFacilityRequest = (token: string, facilityId: string, id: string, signal?: AbortSignal) =>
    request<{ data: FacilityRequestDetail }>(
        `/facility-requests/${encodeURIComponent(id)}?${new URLSearchParams({ facilityId })}`,
        {
            token,
            signal,
        },
    );
/** Sends a staff concern to active facility administrators. @example sendFacilityRequest(token, input); */
export const sendFacilityRequest = (
    token: string,
    body: {
        facilityId: number;
        category: string;
        subject: string;
        message: string;
        startsOn?: string;
        endsOn?: string;
    },
) => request<{ data: { id: string } }>('/facility-requests', { token, method: 'POST', body });
/** Adds an immutable reply and optional administrator status. @example replyFacilityRequest(token, id, input); */
export const replyFacilityRequest = (
    token: string,
    id: string,
    body: { facilityId: number; message: string; status?: FacilityRequestStatus },
) => request(`/facility-requests/${id}/replies`, { token, method: 'POST', body });

/** Records arrival without confirming or starting the appointment. */
export const markAppointmentArrived = (token: string, facilityId: number, appointmentId: number) =>
    request<{ data: { id: number; arrivedAt: string } }>(`/admin/appointments/${appointmentId}/arrival`, {
        method: 'POST',
        token,
        body: { facilityId },
    });
