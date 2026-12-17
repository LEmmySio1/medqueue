import { actionButtonClass } from './actionButtonClass';
import { Link, useSearchParams } from 'react-router-dom';
import { appointmentBookingWindow } from '@medqueue/utils/src/helpers/appointmentSlots.ts';
import { useEffect, useState } from 'react';
import {
    ApiRequestError,
    session,
    cancelAppointmentForChange,
    loadAppointmentChanges,
    loadAppointmentTimes,
    proposeAppointmentChange,
    respondAppointmentChange,
    type RelocationVisit,
    type RelocationProposal,
    type BookableAppointment,
} from '../../api';
import { Notice, LoadingState, ConfirmDialog, FormLabelText } from './index';
import SearchableDropdown from './SearchableDropdown';
import { formatDisplayDate, formatDisplayDateTime, formatDisplayTime } from '../../utils/dateTime';
import { patientCanRespondToProposal, patientProposalAction } from '../../utils/patientVisitActions';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
/** Lets patients and facility teams propose and review consent-based appointment time changes. @example <AppointmentChangesWorkspace patient /> */
export default function AppointmentChangesWorkspace({ patient = false }: { patient?: boolean }) {
    const token = session()?.token ?? '';
    const [searchParams] = useSearchParams();
    const initialAppointmentId = searchParams.get('appointmentId') ?? '';
    const [facility, setFacility] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');
    const [visits, setVisits] = useState<RelocationVisit[]>([]),
        [proposals, setProposals] = useState<RelocationProposal[]>([]),
        [refresh, setRefresh] = useState(0),
        [loading, setLoading] = useState(true),
        [pending, setPending] = useState(false),
        [message, setMessage] = useState(''),
        [error, setError] = useState(false);
    const [visitId, setVisitId] = useState(initialAppointmentId),
        [date, setDate] = useState(() => appointmentBookingWindow().from),
        [slotId, setSlotId] = useState(''),
        [slots, setSlots] = useState<BookableAppointment[]>([]),
        [reason, setReason] = useState('overtime'),
        [note, setNote] = useState(''),
        [decision, setDecision] = useState<{ id: string; action: 'accept' | 'decline' | 'cancel' } | null>(null);
    const [visitSort, setVisitSort] = useState<'date' | 'name'>('date');
    const [cancelOriginal, setCancelOriginal] = useState(false);
    const orderedVisits = [...visits].sort((left, right) => {
        const byDate = left.date.localeCompare(right.date) || (left.time ?? '').localeCompare(right.time ?? '');
        return (
            (visitSort === 'name' ? left.patient.localeCompare(right.patient) || byDate : byDate) || left.id - right.id
        );
    });
    const visit = visits.find((row) => String(row.id) === visitId);
    useRealtimeInvalidation(() => setRefresh((n) => n + 1));
    useEffect(() => {
        const change = () => {
            setFacility(sessionStorage.getItem('medqueue_active_facility') ?? '');
            setVisitId('');
            setSlotId('');
            setMessage('');
            setDecision(null);
            setCancelOriginal(false);
            setVisits([]);
            setProposals([]);
            setSlots([]);
        };
        window.addEventListener('medqueue-facility-change', change);
        window.addEventListener('medqueue:facility-change', change);
        return () => {
            window.removeEventListener('medqueue-facility-change', change);
            window.removeEventListener('medqueue:facility-change', change);
        };
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        if (!token || (!patient && !facility)) return;
        loadAppointmentChanges(token, patient ? undefined : facility, controller.signal, initialAppointmentId)
            .then((result) => {
                if (controller.signal.aborted) return;
                setVisits(result.visits);
                setProposals(result.proposals);
            })
            .catch((error) => {
                if (!controller.signal.aborted) {
                    setMessage(error instanceof Error ? error.message : 'Unable to load appointment changes.');
                    setError(true);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [token, patient, facility, refresh, initialAppointmentId]);
    useEffect(() => {
        const controller = new AbortController();
        if (!visit || !date) return;
        loadAppointmentTimes(token, visit.facilityId, date, controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return;
                const available = result.data.filter((slot) => slot.doctorId === visit.doctorId);
                setSlots(available);
                setSlotId((current) => (available.some((slot) => slot.slotKey === current) ? current : ''));
            })
            .catch(() => {
                if (!controller.signal.aborted) setSlots([]);
            });
        return () => controller.abort();
    }, [visit, token, date, refresh]);
    const save = async () => {
        if (pending) return;
        const selected = slots.find((row) => row.slotKey === slotId);
        if (!visit || !selected) {
            setMessage('Choose a visit and an available time.');
            setError(true);
            return;
        }
        setPending(true);
        try {
            await proposeAppointmentChange(token, {
                appointmentId: Number(visit.id),
                date: selected.scheduledDate,
                time: selected.timeIn,
                reason,
                note,
            });
            setMessage(
                'Proposal sent. The original visit stays in place until the patient and receiving doctor both accept.',
            );
            setError(false);
            setVisitId('');
            setSlotId('');
            setNote('');
            setRefresh((n) => n + 1);
        } catch (error) {
            if (error instanceof ApiRequestError && [409, 422].includes(error.status)) {
                setSlotId('');
                setSlots([]);
                setRefresh((revision) => revision + 1);
            }
            setMessage(error instanceof Error ? error.message : 'Unable to send proposal.');
            setError(true);
        } finally {
            setPending(false);
        }
    };
    const respond = async () => {
        if (!decision || pending) return;
        setPending(true);
        try {
            const { data } = await respondAppointmentChange(token, decision.id, decision.action);
            setDecision(null);
            const messages = {
                accepted: 'The new appointment is confirmed. Open the replacement appointment in Proposals.',
                pending: 'Your acceptance was recorded. The other participant still needs to respond.',
                declined: 'Proposal declined. The original appointment was kept.',
                cancelled: 'Proposal cancelled. The original appointment was kept.',
            };
            setMessage(messages[data.status]);
            setError(false);
            setRefresh((n) => n + 1);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to record decision.');
            setError(true);
        } finally {
            setPending(false);
        }
    };
    const input = 'min-h-11 min-w-0 w-full rounded border border-slate-200 bg-white px-3 text-sm';
    const button = actionButtonClass();
    const orderedProposals = patient
        ? [...proposals].sort((a, b) => Number(patientCanRespondToProposal(b)) - Number(patientCanRespondToProposal(a)))
        : proposals;
    const proposalSection = (
        <section className="grid gap-3" aria-label="Appointment change proposals">
            <h2 className="text-lg font-bold">Proposals</h2>
            {orderedProposals.length === 0 && <p className="text-sm text-slate-500">No appointment changes found.</p>}
            {orderedProposals.map((row) => (
                <article key={row.id} className="rounded border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap justify-between gap-2">
                        <h3 className="font-bold">
                            {row.patient} · {row.reference}
                        </h3>
                        <span className="text-sm font-bold">{row.status}</span>
                    </div>
                    {patient ? (
                        <dl className="mt-3 grid gap-3 rounded border border-[var(--portal-border)] p-3 sm:grid-cols-2">
                            <div>
                                <dt className="text-sm font-bold">
                                    {row.status === 'pending' && row.source_status !== 'cancelled'
                                        ? 'Current appointment'
                                        : 'Original appointment'}
                                </dt>
                                <dd className="text-sm">{formatDisplayDateTime(row.sourceDate, row.sourceTime)}</dd>
                                {row.source_status === 'cancelled' && <dd className="text-sm">Cancelled</dd>}
                            </div>
                            <div>
                                <dt className="text-sm font-bold">Proposed time</dt>
                                <dd className="text-sm">{formatDisplayDateTime(row.date, row.time)}</dd>
                            </div>
                        </dl>
                    ) : (
                        <p className="mt-2 text-sm">{formatDisplayDateTime(row.date, row.time)}</p>
                    )}
                    <p className="mt-2 text-sm">
                        Dr. {row.doctor} · {row.facility}
                    </p>
                    {patient && patientProposalAction(row) && (
                        <p className="mt-2 text-sm font-semibold">{patientProposalAction(row)}</p>
                    )}
                    <p className="mt-2 text-sm">
                        Reason: {row.reason}
                        {row.note ? ' · ' + row.note : ''}
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                        Patient: {row.patient_accepted_at ? 'Accepted' : 'Awaiting acceptance'} · Doctor:{' '}
                        {row.doctor_accepted_at ? 'Accepted' : 'Awaiting acceptance'}
                    </p>
                    {row.replacement_appointment_id && (
                        <p className="mt-2 text-sm font-bold text-teal-800">
                            {row.replacementReference ? (
                                <Link
                                    className="rounded underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                    to={
                                        patient
                                            ? `/patient/appointments/${encodeURIComponent(row.replacementReference)}`
                                            : `/appointments/${encodeURIComponent(row.replacement_appointment_id)}`
                                    }
                                >
                                    View replacement appointment
                                </Link>
                            ) : (
                                'A replacement appointment was created.'
                            )}
                        </p>
                    )}
                    {row.status === 'pending' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {(patientCanRespondToProposal(row) || (row.isDoctor && !row.doctor_accepted_at)) && (
                                <button
                                    className={button}
                                    disabled={pending}
                                    onClick={() => setDecision({ id: row.id, action: 'accept' })}
                                >
                                    Accept new time
                                </button>
                            )}
                            {(row.isPatient || row.isDoctor) && (
                                <button
                                    className={actionButtonClass('dangerOutline')}
                                    disabled={pending}
                                    onClick={() => setDecision({ id: row.id, action: 'decline' })}
                                >
                                    Decline
                                </button>
                            )}
                            {row.isCreator && (
                                <button
                                    className={actionButtonClass('dangerOutline')}
                                    disabled={pending}
                                    onClick={() => setDecision({ id: row.id, action: 'cancel' })}
                                >
                                    Cancel proposal
                                </button>
                            )}
                        </div>
                    )}
                </article>
            ))}
        </section>
    );
    return (
        <div className="grid gap-5">
            <header>
                <h1 className="text-3xl font-bold">Appointment Changes</h1>
                <p className="mt-2 text-sm text-slate-500">
                    Propose another available time for overtime or cancellation. Both the patient and receiving doctor
                    must agree. Ongoing consultations are never interrupted.
                </p>
                <button
                    type="button"
                    disabled={pending || loading}
                    className={`${actionButtonClass('secondary')} mt-3`}
                    onClick={() => setRefresh((n) => n + 1)}
                >
                    Refresh appointment changes
                </button>
                {patient && orderedProposals.length > 0 && (
                    <a
                        href="#propose-appointment-time"
                        className="ml-3 inline-flex min-h-10 items-center rounded px-2 text-sm font-semibold text-[var(--portal-accent,var(--color-clinical))] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                        Propose a different time
                    </a>
                )}
            </header>
            {message && <Notice tone={error ? 'danger' : 'success'}>{message}</Notice>}
            {loading ? (
                <LoadingState label="Loading appointment changes" />
            ) : (
                <>
                    {patient && orderedProposals.length > 0 && proposalSection}
                    <section
                        id="propose-appointment-time"
                        tabIndex={-1}
                        className="scroll-mt-24 rounded border border-slate-200 bg-white p-5"
                    >
                        <h2 className="text-lg font-bold">Propose a different time</h2>
                        <form
                            className="mt-4 grid gap-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void save();
                            }}
                        >
                            <fieldset disabled={pending} className="grid gap-4 disabled:opacity-60">
                                <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
                                    <div className="grid min-w-0 gap-1">
                                        <FormLabelText required>Appointment</FormLabelText>
                                        <SearchableDropdown
                                            ariaLabel="Appointment to relocate"
                                            placeholder="Find an appointment"
                                            searchPlaceholder="Search by patient, reference, doctor, facility, or date"
                                            value={visitId}
                                            onChange={(value) => {
                                                setVisitId(value);
                                                setSlotId('');
                                                setSlots([]);
                                            }}
                                            options={orderedVisits.map((row) => ({
                                                value: String(row.id),
                                                label: row.patient + ' · ' + row.reference,
                                                description:
                                                    row.facility +
                                                    ' · Dr. ' +
                                                    row.doctor +
                                                    ' · ' +
                                                    formatDisplayDate(row.date) +
                                                    ' · ' +
                                                    formatDisplayTime(row.time) +
                                                    ' · ' +
                                                    row.status,
                                            }))}
                                        />
                                    </div>
                                    <div className="grid min-w-0 gap-1">
                                        <FormLabelText>Sort appointments</FormLabelText>
                                        <SearchableDropdown
                                            ariaLabel="Sort appointments"
                                            placeholder="Sort appointments"
                                            searchPlaceholder="Search sort options"
                                            value={visitSort}
                                            onChange={(value) => setVisitSort(value === 'name' ? 'name' : 'date')}
                                            options={[
                                                { value: 'date', label: 'Date and time' },
                                                { value: 'name', label: 'Patient name A–Z' },
                                            ]}
                                        />
                                    </div>
                                </div>
                                {visit && (
                                    <p className="text-sm text-slate-500">
                                        The receiving doctor remains Dr. {visit.doctor} at {visit.facility}. Use
                                        Referrals to change the treating doctor or facility.
                                    </p>
                                )}
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className="grid min-w-0 gap-1 text-sm font-bold">
                                        Proposed date
                                        <input
                                            type="date"
                                            min={appointmentBookingWindow().from}
                                            max={appointmentBookingWindow().to}
                                            required
                                            value={date}
                                            onChange={(event) => {
                                                setDate(event.target.value);
                                                setSlotId('');
                                                setSlots([]);
                                            }}
                                            className={input}
                                        />
                                    </label>
                                    <div className="grid gap-1 text-sm font-bold">
                                        <FormLabelText required>Reason</FormLabelText>
                                        <SearchableDropdown
                                            ariaLabel="Reason"
                                            value={reason}
                                            onChange={setReason}
                                            placeholder="Choose a reason"
                                            searchPlaceholder="Search reasons"
                                            options={[
                                                { value: 'overtime', label: 'Consultation overtime' },
                                                { value: 'cancellation', label: 'Cancellation' },
                                                { value: 'referral', label: 'Referral coordination' },
                                                { value: 'other', label: 'Other scheduling change' },
                                            ]}
                                        />
                                    </div>
                                </div>
                                <SearchableDropdown
                                    ariaLabel="Proposed appointment time"
                                    placeholder="Choose an available time"
                                    searchPlaceholder="Search times"
                                    value={slotId}
                                    onChange={setSlotId}
                                    options={slots.map((slot) => ({
                                        value: slot.slotKey,
                                        label: formatDisplayTime(slot.timeIn),
                                        description: slot.durationMinutes + ' planned minutes',
                                    }))}
                                />
                                <label className="grid gap-1 text-sm font-bold">
                                    Scheduling note (optional)
                                    <textarea
                                        value={note}
                                        onChange={(event) => setNote(event.target.value)}
                                        maxLength={500}
                                        rows={2}
                                        className="rounded border border-slate-200 p-3 text-sm"
                                    />
                                    <span className="text-xs font-normal text-slate-500">
                                        Keep this note about scheduling; do not include medical details.
                                    </span>
                                </label>
                                <button
                                    className={button}
                                    disabled={pending || !visit || !slotId || visit.hasPendingReferral}
                                >
                                    {pending ? 'Sending…' : 'Send proposal'}
                                </button>
                                {visit &&
                                    visit.status !== 'cancelled' &&
                                    (session()?.role !== 'doctor' || visit.status === 'confirmed') && (
                                        <button
                                            type="button"
                                            disabled={pending}
                                            className={actionButtonClass('dangerOutline')}
                                            onClick={() => {
                                                if (!note.trim()) {
                                                    setMessage(
                                                        'Enter a scheduling note as the cancellation reason first.',
                                                    );
                                                    setError(true);
                                                    return;
                                                }
                                                setCancelOriginal(true);
                                            }}
                                        >
                                            Cancel original visit
                                        </button>
                                    )}
                            </fieldset>
                        </form>
                    </section>
                    {(!patient || orderedProposals.length === 0) && proposalSection}
                </>
            )}
            <ConfirmDialog
                isOpen={cancelOriginal}
                title="Cancel original appointment?"
                description="This cancels the selected visit and any outstanding relocation proposal. A new time will require a fresh proposal and both acceptances."
                confirmLabel={pending ? 'Cancelling…' : 'Cancel appointment'}
                confirmDisabled={pending}
                onCancel={() => {
                    if (!pending) setCancelOriginal(false);
                }}
                onConfirm={() => {
                    if (!visit || pending) return;
                    setPending(true);
                    void cancelAppointmentForChange(
                        token,
                        session()?.role ?? '',
                        Number(visit.id),
                        visit.facilityId,
                        note.trim(),
                    )
                        .then(() => {
                            setCancelOriginal(false);
                            setMessage('Appointment cancelled. You can now propose another time with fresh consent.');
                            setError(false);
                            setVisitId('');
                            setSlotId('');
                            setNote('');
                            setRefresh((n) => n + 1);
                        })
                        .catch((error) => {
                            setMessage(error instanceof Error ? error.message : 'Unable to cancel appointment.');
                            setError(true);
                        })
                        .finally(() => setPending(false));
                }}
            />
            <ConfirmDialog
                isOpen={!!decision}
                title="Confirm appointment decision"
                description="The original appointment is preserved until both participants agree. Acceptance rechecks availability; no visit is moved automatically because of overtime."
                confirmLabel={pending ? 'Saving…' : 'Confirm'}
                confirmDisabled={pending}
                tone="warning"
                onCancel={() => {
                    if (!pending) setDecision(null);
                }}
                onConfirm={() => void respond()}
            />
        </div>
    );
}
