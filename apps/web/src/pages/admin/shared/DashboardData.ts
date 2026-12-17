import { useEffect, useRef, useState } from 'react';
import { useRealtimeInvalidation } from '../../../realtime/RealtimeProvider';
import { request, session } from '../../../api';

/**
 * Defines the dashboard Overview type.
 * @example
 * const value: DashboardOverview = undefined as DashboardOverview;
 */

export type DashboardOverview = {
    pendingDecisions?: { referrals: number; changes: number };
    /**
     * Represents stats.
     * @type {{ appointments: number; male: number; female: number; children: number; adults: number; }[]}
     * @example
     * stats: undefined
     */

    stats: Array<{
        pendingToday?: number;
        awaitingIntake?: number;
        readyForDoctor?: number;
        /**
         * Represents appointments.
         * @type {number}
         * @example
         * appointments: undefined
         */
        appointments: number;
        /**
         * Represents male.
         * @type {number}
         * @example
         * male: undefined
         */
        male: number;
        /**
         * Represents female.
         * @type {number}
         * @example
         * female: undefined
         */
        female: number;
        /**
         * Represents children.
         * @type {number}
         * @example
         * children: undefined
         */
        children: number;
        /**
         * Represents adults.
         * @type {number}
         * @example
         * adults: undefined
         */
        adults: number;
    }>;

    /**
     * Represents appointments.
     * @type {{ id: number; appointmentDate: string; appointmentTime: string | null; status: string; patientFirstName: string; patientLastName: string; doctorFirstName: string; doctorLastName: string; }[]}
     * @example
     * appointments: undefined
     */

    appointments: Array<{
        /**
         * Represents id.
         * @type {number}
         * @example
         * id: undefined
         */

        id: number;

        /**
         * Represents appointment Date.
         * @type {string}
         * @example
         * appointmentDate: undefined
         */

        appointmentDate: string;

        /**
         * Represents appointment Time.
         * @type {string | null}
         * @example
         * appointmentTime: undefined
         */

        appointmentTime: string | null;

        /**
         * Represents status.
         * @type {string}
         * @example
         * status: undefined
         */

        status: string;

        /**
         * Represents patient First Name.
         * @type {string}
         * @example
         * patientFirstName: undefined
         */

        patientFirstName: string;

        /**
         * Represents patient Last Name.
         * @type {string}
         * @example
         * patientLastName: undefined
         */

        patientLastName: string;

        /**
         * Represents doctor First Name.
         * @type {string}
         * @example
         * doctorFirstName: undefined
         */

        doctorFirstName: string;

        /**
         * Represents doctor Last Name.
         * @type {string}
         * @example
         * doctorLastName: undefined
         */

        doctorLastName: string;
    }>;

    /**
     * Represents schedules.
     * @type {{ id: number; scheduledDate: string; timeIn: string; timeOut: string; firstName: string; lastName: string; specialization: string; }[]}
     * @example
     * schedules: undefined
     */

    schedules: Array<{
        /**
         * Represents id.
         * @type {number}
         * @example
         * id: undefined
         */

        id: number;

        /**
         * Represents scheduled Date.
         * @type {string}
         * @example
         * scheduledDate: undefined
         */

        scheduledDate: string;

        /**
         * Represents time In.
         * @type {string}
         * @example
         * timeIn: undefined
         */

        timeIn: string;

        /**
         * Represents time Out.
         * @type {string}
         * @example
         * timeOut: undefined
         */

        timeOut: string;

        /**
         * Represents first Name.
         * @type {string}
         * @example
         * firstName: undefined
         */

        firstName: string;

        /**
         * Represents last Name.
         * @type {string}
         * @example
         * lastName: undefined
         */

        lastName: string;

        /**
         * Represents specialization.
         * @type {string}
         * @example
         * specialization: undefined
         */

        specialization: string;
    }>;

    /**
     * Represents doctors.
     * @type {{ id: number; firstName: string; lastName: string; specialization: string; }[]}
     * @example
     * doctors: undefined
     */

    doctors: Array<{
        /**
         * Represents id.
         * @type {number}
         * @example
         * id: undefined
         */
        id: number;
        /**
         * Represents first Name.
         * @type {string}
         * @example
         * firstName: undefined
         */
        firstName: string;
        /**
         * Represents last Name.
         * @type {string}
         * @example
         * lastName: undefined
         */
        lastName: string;
        /**
         * Represents specialization.
         * @type {string}
         * @example
         * specialization: undefined
         */
        specialization: string;
    }>;
};

/**
 * Performs the active Facility operation.
 * @returns () => string, the result of the operation.
 * @example
 * activeFacility()
 */

const activeFacility = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/** Loads the active-facility overview that the signed-in role is authorized to see. @example const data = useDashboardData(); */
export function useDashboardData() {
    /**
     * Stores current for the current module operation.
     * @type {import("../../../api").Session}
     * @example
     * const current = value;
     */

    const current = session()!;

    /**
     * Stores [data, set Data] for the current module operation.
     * @type {[DashboardOverview | null, import("react").Dispatch<import("react").SetStateAction<DashboardOverview | null>>]}
     * @example
     * const [data, setData] = value;
     */

    const [data, setData] = useState<DashboardOverview | null>(null);

    /**
     * Stores [loading, set Loading] for the current module operation.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const refreshDoctorOverview = useRef<(() => void) | null>(null);
    useRealtimeInvalidation(() => refreshDoctorOverview.current?.());
    useEffect(() => {
        let controller: AbortController | null = null;
        let loadedFacility = '';

        /**
         * Performs the load operation.
         * @returns () => void, the result of the operation.
         * @example
         * load()
         */

        const load = () => {
            controller?.abort();

            /**
             * Stores facility Id for the current module operation.
             * @type {string}
             * @example
             * const facilityId = value;
             */

            const facilityId = activeFacility();
            if (facilityId !== loadedFacility || current.role !== 'doctor') setData(null);
            loadedFacility = facilityId;
            if (!facilityId) {
                setLoading(false);
                return;
            }

            /**
             * Stores pending for the current module operation.
             * @type {AbortController}
             * @example
             * const pending = value;
             */

            const pending = new AbortController();
            controller = pending;
            setLoading(true);
            setError('');
            request<{
                /**
                 * Represents data.
                 * @type {DashboardOverview}
                 * @example
                 * data: undefined
                 */
                data: DashboardOverview;
            }>(`/dashboard/overview?facilityId=${facilityId}`, {
                token: current.token,
                signal: pending.signal,
            })
                .then((result) => {
                    if (!pending.signal.aborted) setData(result.data);
                })
                .catch((error: Error) => {
                    if (!pending.signal.aborted && error.name !== 'AbortError') {
                        setData(null);
                        setError(error.message);
                    }
                })
                .finally(() => {
                    if (!pending.signal.aborted) setLoading(false);
                });
        };
        refreshDoctorOverview.current = load;
        load();
        window.addEventListener('medqueue-facility-change', load);

        /**
         * Stores timer for the current module operation.
         * @type {number}
         * @example
         * const timer = value;
         */

        const timer = window.setInterval(load, 60_000);
        return () => {
            refreshDoctorOverview.current = null;
            controller?.abort();
            window.clearInterval(timer);
            window.removeEventListener('medqueue-facility-change', load);
        };
    }, [current.role, current.token]);
    return { data, loading, error, retry: () => refreshDoctorOverview.current?.() };
}
