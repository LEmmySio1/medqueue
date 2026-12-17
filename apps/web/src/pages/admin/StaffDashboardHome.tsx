import CareTasks from './shared/CareTasks';
import { useCallback } from 'react';
import { LoadingState, Notice } from '../../shared/components';
import { useDashboardData } from './shared/DashboardData';
import DashboardMetrics from './shared/DashboardMetrics';
import StaffAppointmentForm from './shared/StaffAppointmentForm';
import { AppointmentRows, dashboardGridClass, DashboardHeading, DashboardPanel } from './shared/DashboardPanels.tsx';

/** Renders the staff front-desk workspace with current-facility metrics and appointment creation. @example <StaffDashboardHome /> */
export default function StaffDashboardHome() {
    /**
     * Stores { data, loading } for the current UI state or rendering flow.
     * @type {{ data: import("./shared/DashboardData").DashboardOverview | null; loading: boolean; }}
     * @example
     * const { data, loading } = value;
     */

    const { data, loading, error, retry } = useDashboardData();

    /**
     * Stores refresh for the current UI state or rendering flow.
     * @type {() => boolean}
     * @example
     * const refresh = value;
     */

    const refresh = useCallback(() => window.dispatchEvent(new Event('medqueue-facility-change')), []);
    return (
        <>
            <DashboardHeading
                eyebrow="Front Desk Operations"
                title="Today’s Appointment Desk"
                description="Review the current facility queue and create a patient appointment."
            />
            {error && (
                <Notice tone="danger">
                    {error}{' '}
                    <button type="button" className="underline" onClick={retry}>
                        Try again
                    </button>
                </Notice>
            )}
            <CareTasks stats={data?.stats[0]} />
            <DashboardMetrics stats={data?.stats[0]} />
            {loading && <LoadingState label="Loading today’s appointment queue" />}
            <section className={`${dashboardGridClass} mt-7 grid gap-6 xl:grid-cols-2`}>
                <DashboardPanel
                    title="Today’s Appointments"
                    detail="All appointments assigned to the current facility."
                    empty="No appointments are scheduled at this facility today."
                >
                    {data?.appointments.length ? <AppointmentRows appointments={data.appointments} /> : null}
                </DashboardPanel>
                <StaffAppointmentForm onCreated={refresh} />
            </section>
        </>
    );
}
