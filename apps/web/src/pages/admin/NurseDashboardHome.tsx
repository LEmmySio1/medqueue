import CareTasks from './shared/CareTasks';
import { LoadingState, Notice } from '../../shared/components';
import { AppointmentRows, DashboardHeading, DashboardPanel, dashboardGridClass } from './shared/DashboardPanels';
import { useDashboardData } from './shared/DashboardData';
import NurseSchedulePairing from './shared/NurseSchedulePairing';
import DashboardMetrics from './shared/DashboardMetrics';

/** Renders the nurse’s facility care-coordination workspace. @example <NurseDashboardHome /> */
export default function NurseDashboardHome() {
    /**
     * Stores { data, loading } for the current UI state or rendering flow.
     * @type {{ data: import("./shared/DashboardData").DashboardOverview | null; loading: boolean; }}
     * @example
     * const { data, loading } = value;
     */

    const { data, loading, error, retry } = useDashboardData();

    /**
     * Stores doctors for the current UI state or rendering flow.
     * @type {{ id: number; firstName: string; lastName: string; specialization: string; }[]}
     * @example
     * const doctors = value;
     */

    const doctors = data?.doctors ?? [];
    return (
        <>
            <DashboardHeading
                eyebrow="Care Coordination"
                title="Today’s Care Coordination"
                description="Coordinate today’s facility appointments and available doctors."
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
            {loading && <LoadingState label="Loading facility care activity" />}
            <section className={`${dashboardGridClass} mt-7 grid gap-6 xl:grid-cols-2`}>
                <DashboardPanel
                    title="Today’s Appointments"
                    detail="All appointments assigned to the current facility."
                    empty="No appointments are scheduled at this facility today."
                >
                    {data?.appointments.length ? <AppointmentRows appointments={data.appointments} /> : null}
                </DashboardPanel>
                <DashboardPanel
                    title="Doctors Available Today"
                    detail="Doctors with a schedule at the current facility today."
                    empty="No doctors have a schedule at this facility today."
                >
                    {doctors.length
                        ? doctors.map((doctor) => (
                              <div key={doctor.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                                  <p className="font-bold text-slate-900">
                                      Dr. {doctor.firstName} {doctor.lastName}
                                  </p>
                                  <p className="text-right text-slate-500">{doctor.specialization}</p>
                              </div>
                          ))
                        : null}
                </DashboardPanel>
                <NurseSchedulePairing />
            </section>
        </>
    );
}
