import CareTasks from './shared/CareTasks';
import { LoadingState, Notice } from '../../shared/components';
import {
    AppointmentRows,
    DashboardHeading,
    DashboardPanel,
    dashboardGridClass,
    ScheduleRows,
} from './shared/DashboardPanels';
import { useDashboardData } from './shared/DashboardData';
import DashboardMetrics from './shared/DashboardMetrics';
import DoctorPendingDecisions from './DoctorPendingDecisions';

/** Renders the doctor’s facility-specific clinical schedule and patient workload. @example <DoctorDashboardHome /> */
export default function DoctorDashboardHome() {
    /**
     * Stores { data, loading } for the current UI state or rendering flow.
     * @type {{ data: import("./shared/DashboardData").DashboardOverview | null; loading: boolean; }}
     * @example
     * const { data, loading } = value;
     */

    const { data, loading, error, retry } = useDashboardData();
    return (
        <>
            <DashboardHeading
                eyebrow="Clinical Workspace"
                title="My Practice Today"
                description="Your confirmed visits today, ongoing consultations, and upcoming sessions at the current facility."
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
            <DoctorPendingDecisions summary={data?.pendingDecisions} />
            <DashboardMetrics stats={data?.stats[0]} />
            {loading && <LoadingState label="Loading your clinical schedule" />}
            <section className={`${dashboardGridClass} mt-7 grid gap-6 xl:grid-cols-2`}>
                <DashboardPanel
                    title="My Appointments Today"
                    detail="Your confirmed visits today and ongoing consultations at this facility."
                    empty="You have no confirmed visits today or ongoing consultations at this facility."
                >
                    {data?.appointments.length ? (
                        <AppointmentRows appointments={data.appointments} showDoctor={false} showDate showStatus />
                    ) : null}
                </DashboardPanel>
                <DashboardPanel
                    title="My Upcoming Schedules"
                    detail="Your next scheduled sessions at this facility."
                    empty="You have no upcoming sessions at this facility."
                >
                    {data?.schedules.length ? <ScheduleRows schedules={data.schedules} /> : null}
                </DashboardPanel>
            </section>
        </>
    );
}
