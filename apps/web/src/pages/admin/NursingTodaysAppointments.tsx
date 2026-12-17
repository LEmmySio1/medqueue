import { intakeProgress } from '../../utils/careProgress';
import ArrivalIndicator from '../../shared/components/ArrivalIndicator';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { request, saveAppointmentVitals, session, type AppointmentVitals } from '../../api';
import { LoadingState, Notice } from '../../shared/components';
import AppointmentVitalsDialog from '../../shared/components/AppointmentVitalsDialog';
import { formatDisplayDateTime } from '../../utils/dateTime';
import { filterAppointmentSearch } from '../../utils/appointmentSearch';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';

type VitalAppointment = {
    arrivedAt: string | null;
    id: number;
    referenceCode: string;
    status: 'confirmed' | 'ongoing' | 'completed';
    appointmentDate: string;
    appointmentTime: string | null;
    patientName: string;
    doctorName: string;
    specialization: string | null;
} & AppointmentVitals;

/** Provides the current-day clinical intake board for nurses and staff. */
export default function NursingTodaysAppointments() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [rows, setRows] = useState<VitalAppointment[]>([]);
    const [appointmentSearch, setAppointmentSearch] = useState('');
    const [queueFilter, setQueueFilter] = useState('All');
    const [selected, setSelected] = useState<VitalAppointment | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [savedReference, setSavedReference] = useState('');
    const [facilityId, setFacilityId] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');
    const token = session()?.token;
    const controller = useRef<AbortController | null>(null);
    const load = useCallback(
        (openSelected = true) => {
            controller.current?.abort();
            const pending = new AbortController();
            controller.current = pending;
            if (!token || !facilityId) {
                setRows([]);
                setLoading(false);
                return;
            }
            setLoading(true);
            setError('');
            request<{ data: VitalAppointment[] }>(
                `/nursing/appointments/today?facilityId=${encodeURIComponent(facilityId)}`,
                { token, signal: pending.signal },
            )
                .then(({ data }) => {
                    if (pending.signal.aborted || facilityId !== sessionStorage.getItem('medqueue_active_facility'))
                        return;
                    setRows(data);
                    const appointmentId = Number(searchParams.get('appointmentId'));
                    if (openSelected && appointmentId)
                        setSelected(data.find((appointment) => appointment.id === appointmentId) ?? null);
                })
                .catch((reason: Error) => {
                    if (!pending.signal.aborted) {
                        setRows([]);
                        setError(reason.message);
                    }
                })
                .finally(() => {
                    if (!pending.signal.aborted) setLoading(false);
                });
        },
        [token, facilityId, searchParams],
    );
    useRealtimeInvalidation(() => load(false));
    useEffect(() => {
        load();
        const onFacilityChange = () => {
            controller.current?.abort();
            setRows([]);
            setSelected(null);
            setFacilityId(sessionStorage.getItem('medqueue_active_facility') ?? '');
        };
        window.addEventListener('medqueue-facility-change', onFacilityChange);
        return () => {
            controller.current?.abort();
            window.removeEventListener('medqueue-facility-change', onFacilityChange);
        };
    }, [load]);
    const visibleRows = filterAppointmentSearch(rows, appointmentSearch).filter(
        (row) => queueFilter === 'All' || intakeProgress(row) === queueFilter,
    );
    return (
        <>
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Clinical intake</p>
                    <h1 className="mt-1 text-balance text-3xl font-extrabold text-teal-950">Today’s Appointments</h1>
                    <p className="mt-2 max-w-2xl text-pretty text-sm leading-6 text-slate-600">
                        Confirmed and ongoing patients ready for vital signs assessment, plus completed visits for
                        review.
                    </p>
                </div>
            </section>
            {!facilityId && (
                <div className="mt-6">
                    <Notice tone="warning">Choose your assigned facility to view today’s appointments.</Notice>
                </div>
            )}
            {savedReference && (
                <div className="mt-6">
                    <Notice tone="success" onClose={() => setSavedReference('')}>
                        Vitals saved for {savedReference}.
                    </Notice>
                </div>
            )}
            {error && (
                <div className="mt-6">
                    <Notice tone="danger">
                        {error}{' '}
                        <button type="button" className="underline" onClick={() => load(false)}>
                            Try again
                        </button>
                    </Notice>
                </div>
            )}
            {loading ? (
                <LoadingState label="Loading confirmed appointments" />
            ) : (
                <section
                    className="mt-7 overflow-hidden rounded border border-slate-200 bg-white"
                    aria-label="Today’s clinical intake queue"
                >
                    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-100 bg-teal-50/50 px-5 py-4 sm:px-6">
                        <div>
                            <h2 className="text-balance font-extrabold text-teal-950">Clinical intake queue</h2>
                            <p aria-live="polite" className="mt-1 text-pretty text-sm text-slate-600">
                                {visibleRows.length} of {rows.length} appointments shown
                            </p>
                        </div>
                        <input
                            type="search"
                            value={appointmentSearch}
                            onChange={(event) => setAppointmentSearch(event.target.value)}
                            placeholder="Search appointments"
                            aria-label="Search by reference, patient name, date, or time"
                            className="h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm sm:w-56"
                        />
                    </header>
                    <div
                        className="flex flex-wrap gap-2 border-b border-slate-200 p-4"
                        aria-label="Intake progress filters"
                    >
                        {['All', 'Arrival not recorded', 'Awaiting intake', 'Ready for doctor'].map((filter) => (
                            <button
                                type="button"
                                key={filter}
                                aria-pressed={queueFilter === filter}
                                onClick={() => setQueueFilter(filter)}
                                className={`rounded border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 ${queueFilter === filter ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-300'}`}
                            >
                                {filter} (
                                {rows.filter((row) => filter === 'All' || intakeProgress(row) === filter).length})
                            </button>
                        ))}
                    </div>
                    {visibleRows.length ? (
                        <div className="grid gap-5 p-5 md:grid-cols-2 xl:grid-cols-3 sm:p-6">
                            {visibleRows.map((row) => {
                                const vitalsRecorded = row.hasRecordedVitals;
                                const canRecordVitals = row.status !== 'completed';
                                return (
                                    <article
                                        key={row.id}
                                        className="flex min-h-72 flex-col overflow-hidden rounded border border-slate-200 bg-white shadow-sm"
                                    >
                                        <div className="flex items-start justify-between gap-3 border-b border-teal-100 px-5 py-4">
                                            <div className="min-w-0">
                                                <p className="text-xs font-semibold text-teal-700">
                                                    {row.referenceCode}
                                                </p>
                                                <h3 className="mt-1 truncate text-balance text-xl font-extrabold text-slate-900">
                                                    {row.patientName}
                                                </h3>
                                            </div>
                                            <span className="shrink-0 rounded bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                                                {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
                                            </span>
                                        </div>
                                        <div className="space-y-4 px-5 py-4">
                                            <ArrivalIndicator
                                                key={`${facilityId}-${row.id}`}
                                                appointmentId={row.id}
                                                facilityId={facilityId}
                                                arrivedAt={row.arrivedAt}
                                                hasVitals={row.hasRecordedVitals}
                                                status={row.status}
                                                onRecorded={() => load(false)}
                                            />
                                            <div>
                                                <p className="text-xs font-bold uppercase text-teal-700">Scheduled</p>
                                                <p className="mt-1 text-sm font-semibold tabular-nums text-slate-800">
                                                    {formatDisplayDateTime(row.appointmentDate, row.appointmentTime)}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold uppercase text-teal-700">
                                                    Appointed doctor
                                                </p>
                                                <p className="mt-1 text-sm font-bold text-slate-900">
                                                    Dr. {row.doctorName}
                                                </p>
                                                <p className="mt-1 text-sm text-slate-600">
                                                    {row.specialization ?? 'General care'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4">
                                            <p className="text-xs font-semibold text-slate-600">
                                                {vitalsRecorded
                                                    ? 'Vitals previously recorded'
                                                    : 'Vitals not yet recorded'}
                                            </p>
                                            {canRecordVitals ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelected(row)}
                                                    className="min-h-10 shrink-0 rounded bg-teal-800 px-3.5 text-sm font-bold text-white hover:bg-teal-950"
                                                >
                                                    {vitalsRecorded ? 'Update Vitals' : 'Record vitals'}
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(`/appointments/${row.id}`)}
                                                    className="min-h-10 shrink-0 rounded bg-slate-700 px-3.5 text-sm font-bold text-white hover:bg-slate-800"
                                                >
                                                    Outcome
                                                </button>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="p-8 text-center">
                            {(appointmentSearch || queueFilter !== 'All') && (
                                <button
                                    type="button"
                                    className="mb-3 font-semibold text-teal-800 underline"
                                    onClick={() => {
                                        setAppointmentSearch('');
                                        setQueueFilter('All');
                                    }}
                                >
                                    Clear filters
                                </button>
                            )}
                            <h3 className="text-balance text-lg font-extrabold text-slate-900">
                                {appointmentSearch.trim() || queueFilter !== 'All'
                                    ? 'No appointments match your search'
                                    : 'No appointments ready for intake today'}
                            </h3>
                            <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-slate-600">
                                {appointmentSearch.trim()
                                    ? 'Try a different search or clear it to see the queue.'
                                    : 'Confirmed, ongoing, and completed appointments appear here for clinical intake.'}
                            </p>
                        </div>
                    )}
                </section>
            )}
            {selected && token && (
                <AppointmentVitalsDialog
                    key={selected.id}
                    selected={selected}
                    onClose={() => setSelected(null)}
                    onSave={async (values) => {
                        await saveAppointmentVitals('nursing', selected.id, Number(facilityId), token, values);
                        if (sessionStorage.getItem('medqueue_active_facility') === facilityId) {
                            setSavedReference(selected.referenceCode ?? 'this visit');
                            load(false);
                        }
                    }}
                />
            )}
        </>
    );
}
