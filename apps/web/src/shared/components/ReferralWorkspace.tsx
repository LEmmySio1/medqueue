import { referralNextStep } from '../../utils/careProgress';
import { actionButtonClass } from './actionButtonClass';
import SearchableDropdown from './SearchableDropdown';
import { Link } from 'react-router-dom';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { useEffect, useRef, useState } from 'react';
import {
    createReferral,
    decideReferral,
    loadReferral,
    loadReferrals,
    referralDocument,
    referralOptions,
    session,
    uploadManagedFile,
} from '../../api';
import type { ReferralDetail, ReferralSummary } from '../../api';
import { ConfirmDialog, LoadingState, Notice } from './index';
import { formatDisplayDate, formatDisplayInstantDateTime } from '../../utils/dateTime';

const inputClass = 'mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-ink';
const buttonClass = actionButtonClass();

function isClosedReferral(status: string) {
    return status === 'cancelled' || status === 'declined';
}

function ClinicalFields({ value, fieldName = '' }: { value: unknown; fieldName?: string }) {
    if (value === null || value === undefined || value === '') return <span>Not recorded</span>;
    if (Array.isArray(value))
        return value.length ? (
            <div className="grid gap-3">
                {value.map((item, index) => (
                    <div key={index}>
                        <ClinicalFields value={item} />
                    </div>
                ))}
            </div>
        ) : (
            <span>None included</span>
        );
    if (typeof value === 'object')
        return (
            <dl className="grid gap-3 sm:grid-cols-2">
                {Object.entries(value).map(([key, item]) => (
                    <div key={key}>
                        <dt className="text-xs font-bold text-teal-800">
                            {(
                                {
                                    patientId: 'Patient ID',
                                    dateOfBirth: 'Date of birth',
                                    sex: 'Sex (recorded gender)',
                                    heart_rate: 'Heart rate (bpm)',
                                    blood_oxygen_level: 'Blood oxygen (%)',
                                    temperature: 'Temperature (°C)',
                                    blood_glucose: 'Blood glucose',
                                    blood_pressure: 'Blood pressure',
                                    alergies: 'Allergies',
                                    currentOutcome: 'Current consultation notes',
                                    previousVitals: 'Previous vital signs',
                                } as Record<string, string>
                            )[key] ?? key.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1')}
                        </dt>
                        <dd className="break-words whitespace-pre-wrap text-sm">
                            <ClinicalFields value={item} fieldName={key} />
                        </dd>
                    </div>
                ))}
            </dl>
        );
    let display = String(value);
    if (typeof value === 'string' && ['dateOfBirth', 'appointment_date'].includes(fieldName))
        display = formatDisplayDate(value);
    else if (typeof value === 'string' && /(_at|At)$/.test(fieldName)) display = formatDisplayInstantDateTime(value);
    if (typeof value === 'string') {
        try {
            const document = JSON.parse(value) as { type?: string; content?: unknown[] };
            if (document.type === 'doc') {
                const plain = (node: unknown): string => {
                    if (!node || typeof node !== 'object') return '';
                    const n = node as { text?: string; type?: string; content?: unknown[] };
                    return n.text ?? n.content?.map(plain).join(n.type === 'doc' ? '\n' : '') ?? '';
                };
                display = plain(document) || 'Not recorded';
            }
        } catch {
            /* Non-document clinical text is displayed as text. */
        }
    }
    return <span>{display}</span>;
}

/** Participant-only referrals within and between facilities. @example <ReferralWorkspace patient={false} /> */
export default function ReferralWorkspace({
    patient,
    onBook,
}: {
    patient: boolean;
    onBook?: (context: {
        facilityId: string;
        doctorId: string;
        referralId: string;
        preferredDate?: string;
        preferredTime?: string;
    }) => void;
}) {
    const current = session();
    const token = current?.token ?? '';
    const [facility, setFacility] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');
    const [showClosed, setShowClosed] = useState(false);
    const [rows, setRows] = useState<ReferralSummary[]>([]);
    const [page, setPage] = useState(1);
    const [visitSearch, setVisitSearch] = useState('');
    const [options, setOptions] = useState<Awaited<ReturnType<typeof referralOptions>>['data']>({
        doctors: [],
        visits: [],
        facilities: [],
    });
    const [detail, setDetail] = useState<ReferralDetail | null>(null);
    const [selected, setSelected] = useState<ReferralSummary | null>(null);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [sendFeedback, setSendFeedback] = useState<{ tone: 'info' | 'success' | 'danger'; text: string } | null>(
        null,
    );
    const sendFeedbackRef = useRef<HTMLDivElement>(null);
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const [decision, setDecision] = useState<'accept' | 'decline' | 'cancel' | null>(null);
    const [appointment, setAppointment] = useState('');
    const [receiver, setReceiver] = useState('');
    const [destinationFacility, setDestinationFacility] = useState(
        () => sessionStorage.getItem('medqueue_active_facility') ?? '',
    );
    const [symptoms, setSymptoms] = useState('');
    const [medications, setMedications] = useState('');
    const [history, setHistory] = useState('');
    const attachmentInputRef = useRef<HTMLInputElement>(null);
    const [files, setFiles] = useState<{ id: string; name: string }[]>([]);
    const generation = useRef(0);
    useEffect(() => {
        if (sendFeedback) sendFeedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }, [sendFeedback]);
    useRealtimeInvalidation(() => setRefresh((n) => n + 1));
    useEffect(() => {
        const change = (event: Event) => {
            if (event instanceof StorageEvent && event.key !== 'medqueue_active_facility') return;
            generation.current++;
            setFacility(sessionStorage.getItem('medqueue_active_facility') ?? '');
            setDestinationFacility(sessionStorage.getItem('medqueue_active_facility') ?? '');
            setLoading(true);
            setDetail(null);
            setSelected(null);
            setDecision(null);
            setRows([]);
            setShowClosed(false);
            setPage(1);
            setVisitSearch('');
            setOptions({ doctors: [], visits: [], facilities: [] });
            setAppointment('');
            setReceiver('');
            setSymptoms('');
            setMedications('');
            setHistory('');
            setFiles([]);
            setError('');
            setSendFeedback(null);
        };
        window.addEventListener('medqueue:facility-change', change);
        window.addEventListener('storage', change);
        return () => {
            window.removeEventListener('medqueue:facility-change', change);
            window.removeEventListener('storage', change);
        };
    }, []);
    useEffect(() => {
        generation.current++;
        const controller = new AbortController();
        if (!token || (!patient && !facility)) return;
        loadReferrals(token, patient ? undefined : facility, controller.signal, undefined, page)
            .then((list) => {
                if (!controller.signal.aborted) {
                    setRows(list.data);
                    setSelected((old) => {
                        const updated = old && list.data.find((row) => row.id === old.id);
                        return updated && !isClosedReferral(updated.status) ? updated : null;
                    });
                }
            })
            .catch((e) => {
                if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load referrals.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [facility, patient, refresh, token, page]);
    useEffect(() => {
        if (patient || !token || !facility) return;
        const controller = new AbortController();
        const timer = window.setTimeout(
            () =>
                referralOptions(token, facility, controller.signal, destinationFacility || facility, visitSearch)
                    .then((result) => {
                        if (!controller.signal.aborted) setOptions(result.data);
                    })
                    .catch((error) => {
                        if (!controller.signal.aborted) setError(error.message);
                    }),
            150,
        );
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [facility, destinationFacility, patient, refresh, token, visitSearch]);
    const reload = () => {
        setLoading(true);
        setDetail(null);
        setSelected(null);
        setDecision(null);
        setError('');
        setRows([]);
        setRefresh((n) => n + 1);
    };

    const open = async (row: ReferralSummary) => {
        const version = ++generation.current;
        setDecision(null);
        setPending(true);
        setDetail(null);
        setSelected(null);
        setError('');
        try {
            const result = await loadReferral(token, row.id);
            if (version === generation.current) {
                setDetail(result.data);
                setSelected(row);
            }
        } catch (e) {
            if (version === generation.current) setError(e instanceof Error ? e.message : 'Unable to open referral.');
        } finally {
            setPending(false);
        }
    };
    const upload = async (items: FileList | null) => {
        if (!items || pending) return;
        if (items.length + files.length > 10) {
            setError('Attach up to 10 documents.');
            return;
        }
        const version = generation.current;
        setPending(true);
        setError('');
        try {
            for (const file of Array.from(items)) {
                const result = await uploadManagedFile(file, token, 'private');
                if (version === generation.current)
                    setFiles((old) => [...old, { id: result.data.id, name: file.name }]);
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to upload document.');
        } finally {
            setPending(false);
        }
    };
    const send = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending) return;
        setPending(true);
        setError('');
        setMessage('');
        setSendFeedback({ tone: 'info', text: 'Sending referral…' });
        const recipientName =
            options.doctors.find((doctor) => String(doctor.id) === receiver)?.name ?? 'the receiving doctor';
        try {
            await createReferral(token, {
                facilityId: Number(facility),
                destinationFacilityId: Number(destinationFacility || facility),
                appointmentId: Number(appointment),
                receiverDoctorId: Number(receiver),
                symptoms,
                medications,
                historySummary: history,
                fileIds: files.map((f) => f.id),
            });
            setAppointment('');
            setReceiver('');
            setSymptoms('');
            setMedications('');
            setHistory('');
            setFiles([]);
            setSendFeedback({
                tone: 'success',
                text: `Referral sent to ${recipientName}. Both must accept before handoff. Care at a different facility must then be booked separately.`,
            });
            reload();
        } catch (e) {
            setSendFeedback({
                tone: 'danger',
                text:
                    e instanceof Error
                        ? e.message
                        : 'Unable to send referral. Your entries have been kept; please try again.',
            });
        } finally {
            setPending(false);
        }
    };
    const respond = async () => {
        if (!selected || isClosedReferral(selected.status) || !decision || pending) return;
        setPending(true);
        setError('');
        try {
            await decideReferral(token, selected.id, decision);
            if (decision !== 'accept') setShowClosed(false);
            setMessage(
                decision === 'cancel'
                    ? 'Referral cancelled.'
                    : decision === 'decline'
                      ? 'Referral declined.'
                      : 'Referral decision saved. Both acceptances are required; care at a different facility is booked separately.',
            );
            reload();
        } catch (e) {
            setDecision(null);
            setError(e instanceof Error ? e.message : 'Unable to save decision.');
        } finally {
            setPending(false);
        }
    };
    const download = async (file: { id: string; name: string }) => {
        if (!detail || !selected || isClosedReferral(detail.status) || pending) return;
        setPending(true);
        setError('');
        try {
            const blob = await referralDocument(token, detail.id, file.id);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = file.name;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to download document.');
        } finally {
            setPending(false);
        }
    };
    const closedCount = rows.filter((row) => isClosedReferral(row.status)).length;
    const visibleRows = rows.filter((row) => showClosed || !isClosedReferral(row.status));

    return (
        <section className="w-full" aria-busy={pending || loading}>
            <h1 className="text-3xl font-extrabold text-teal-950">Referrals</h1>
            <p className="mt-2 text-sm text-slate-600">
                Referrals share selected information with the named receiving doctor. Both the patient and receiving
                doctor must accept. Transfers within this facility change the treating doctor; transfers to another
                facility close the source visit as referred and require a separate booking.
            </p>
            <div className="mt-4" aria-live="polite">
                {error && <Notice tone="danger">{error}</Notice>}
                {message && <Notice>{message}</Notice>}
            </div>
            {!patient && !facility && <Notice>Choose an active facility to manage referrals.</Notice>}
            {(page > 1 || rows.length === 100) && (
                <nav aria-label="Referral pages" className="flex items-center gap-2">
                    <button
                        type="button"
                        className={actionButtonClass('secondary')}
                        disabled={loading || page === 1}
                        onClick={() => setPage(page - 1)}
                    >
                        Previous
                    </button>
                    Page {page}
                    <button
                        type="button"
                        className={actionButtonClass('secondary')}
                        disabled={loading || rows.length < 100}
                        onClick={() => setPage(page + 1)}
                    >
                        Next
                    </button>
                </nav>
            )}
            <button className={`${actionButtonClass('secondary')} mt-4`} disabled={pending || loading} onClick={reload}>
                Refresh referrals
            </button>
            {closedCount > 0 && (
                <label className="ml-4 inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                        type="checkbox"
                        checked={showClosed}
                        onChange={(event) => setShowClosed(event.target.checked)}
                    />
                    Show cancelled and declined referrals ({closedCount})
                </label>
            )}
            {loading && (patient || facility) ? (
                <LoadingState />
            ) : (
                <div className="mt-5 grid gap-4">
                    {!visibleRows.length && <p>{closedCount ? 'No current referrals.' : 'No referrals found.'}</p>}
                    {visibleRows.map((row) => (
                        <article key={row.id} className="rounded border border-slate-200 bg-white p-4">
                            <p className="text-xs font-bold uppercase text-teal-800">
                                {!patient && row.isSender && row.status === 'accepted'
                                    ? 'Transferred · Read-only history'
                                    : `Referral · ${row.status}`}
                            </p>
                            <h2 className="mt-1 font-bold">{row.patient}</h2>
                            <p className="mt-2 rounded bg-teal-50 p-2 text-sm font-semibold text-teal-900">
                                {referralNextStep(row)}
                            </p>
                            <p className="text-sm">
                                {row.sender} → {row.receiver}
                            </p>
                            <p className="mt-1 text-sm">
                                {row.sourceFacility} → {row.destinationFacility}
                            </p>
                            {!patient && row.isSender && row.status === 'accepted' && (
                                <p className="mt-2 text-sm">
                                    Referred to {row.receiver}. This appointment is no longer in your active workload;
                                    your shared information and original notes remain here.
                                </p>
                            )}
                            {row.transferred_at && (
                                <p className="mt-1 text-xs">
                                    Handoff completed {formatDisplayInstantDateTime(row.transferred_at)}
                                </p>
                            )}
                            {row.status === 'pending' && (
                                <p className="mt-2 text-sm">
                                    Patient: {row.patient_accepted_at ? 'accepted' : 'awaiting acceptance'} · Receiving
                                    doctor: {row.doctor_accepted_at ? 'accepted' : 'awaiting acceptance'}
                                </p>
                            )}
                            <p className="mt-1 text-xs">
                                {formatDisplayInstantDateTime(row.created_at)} · Reference {row.id}
                            </p>
                            {!isClosedReferral(row.status) && (
                                <button
                                    className={`${buttonClass} mt-3`}
                                    disabled={pending}
                                    onClick={() => void open(row)}
                                >
                                    View referral
                                </button>
                            )}
                        </article>
                    ))}
                </div>
            )}
            {detail && selected && !isClosedReferral(detail.status) && (
                <section className="mt-6 rounded border border-teal-200 bg-white p-5" aria-label="Referral details">
                    <h2 className="text-xl font-bold">
                        {selected.sender} → {selected.receiver}
                    </h2>
                    <p className="mt-2 text-sm">Referral reference: {detail.id}</p>
                    <h3 className="mt-5 font-bold">Patient and selected vital signs</h3>
                    <ClinicalFields value={detail.snapshot} />
                    <h3 className="mt-5 font-bold">Medical history summary</h3>
                    <p className="whitespace-pre-wrap text-sm">{detail.history_summary || 'Not included'}</p>
                    <h3 className="mt-4 font-bold">Currently taking medication</h3>
                    <p className="whitespace-pre-wrap text-sm">{detail.medications || 'Not recorded'}</p>
                    <h3 className="mt-4 font-bold">Current symptoms and referral reason</h3>
                    <p className="whitespace-pre-wrap text-sm">{detail.symptoms}</p>
                    <h3 className="mt-4 font-bold">Private documents</h3>
                    {detail.files.length ? (
                        detail.files.map((file) => (
                            <button
                                key={file.id}
                                className="mr-3 mt-2 rounded text-sm text-teal-800 underline"
                                disabled={pending}
                                onClick={() => void download(file)}
                            >
                                {file.name}
                            </button>
                        ))
                    ) : (
                        <p className="text-sm">None attached</p>
                    )}
                    {detail.archivedOutcomes.map((old, index) => (
                        <div key={index} className="mt-4">
                            <h3 className="font-bold">Preserved notes by referring doctor #{old.author_doctor_id}</h3>
                            <ClinicalFields value={old.outcome} />
                        </div>
                    ))}
                    {patient &&
                        detail.status === 'accepted' &&
                        detail.facility_id !== detail.destination_facility_id &&
                        !detail.destination_appointment_id &&
                        onBook && (
                            <div className="mt-5">
                                <p className="mb-2 text-sm">
                                    Your source visit is recorded as referred. Choose an available time at{' '}
                                    {selected.destinationFacility}.
                                </p>
                                {detail.source_date && detail.source_time && (
                                    <button
                                        type="button"
                                        className={buttonClass}
                                        disabled={pending}
                                        onClick={() =>
                                            onBook({
                                                facilityId: String(detail.destination_facility_id),
                                                doctorId: String(detail.receiver_doctor_id),
                                                referralId: detail.id,
                                                preferredDate: detail.source_date!,
                                                preferredTime: detail.source_time!,
                                            })
                                        }
                                    >
                                        Check original appointment time
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className={buttonClass}
                                    disabled={pending}
                                    onClick={() =>
                                        onBook({
                                            facilityId: String(detail.destination_facility_id),
                                            doctorId: String(detail.receiver_doctor_id),
                                            referralId: detail.id,
                                        })
                                    }
                                >
                                    Choose another available time
                                </button>
                            </div>
                        )}
                    {patient &&
                        detail.status === 'accepted' &&
                        detail.facility_id === detail.destination_facility_id && (
                            <p className="mt-4">
                                Your transferred visit keeps its scheduled time.{' '}
                                <Link
                                    className="font-bold text-teal-800 underline"
                                    to={
                                        '/patient/appointment-changes?appointmentId=' +
                                        encodeURIComponent(detail.appointment_id)
                                    }
                                >
                                    Propose a different time
                                </Link>
                            </p>
                        )}
                    {detail.destination_appointment_id && (
                        <div className="mt-4 space-y-2 text-sm">
                            <p>A separate destination appointment is linked to this referral.</p>
                            {patient && (
                                <>
                                    <p>
                                        If that booking was cancelled, propose another time. You and the receiving
                                        doctor must both accept it.
                                    </p>
                                    <Link
                                        to={
                                            '/patient/appointment-changes?appointmentId=' +
                                            encodeURIComponent(detail.destination_appointment_id)
                                        }
                                        className="inline-block rounded font-bold text-teal-800 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                    >
                                        Review appointment changes
                                    </Link>
                                </>
                            )}
                        </div>
                    )}
                    {selected.status === 'pending' && (
                        <div className="mt-5 flex flex-wrap gap-3">
                            {(patient || selected.isReceiver) && (
                                <>
                                    <button
                                        className={buttonClass}
                                        disabled={
                                            pending ||
                                            (patient ? !!selected.patient_accepted_at : !!selected.doctor_accepted_at)
                                        }
                                        onClick={() => setDecision('accept')}
                                    >
                                        {patient ? 'Accept referral and handoff' : 'Accept patient referral'}
                                    </button>
                                    <button
                                        className={actionButtonClass('dangerOutline')}
                                        disabled={pending}
                                        onClick={() => setDecision('decline')}
                                    >
                                        Decline referral
                                    </button>
                                </>
                            )}
                            {!patient && selected.isSender && (
                                <button
                                    className={actionButtonClass('dangerOutline')}
                                    disabled={pending}
                                    onClick={() => setDecision('cancel')}
                                >
                                    Cancel referral
                                </button>
                            )}
                        </div>
                    )}
                </section>
            )}
            {!patient && facility && (
                <form
                    className="mt-8 rounded border border-slate-200 bg-white p-5"
                    onSubmit={(event) => void send(event)}
                >
                    <h2 className="text-xl font-bold">Refer a patient</h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Choose your confirmed or ongoing visit, the receiving facility, and its doctor. Include only
                        relevant clinical information. Laboratory reports and imaging can be attached as private
                        documents.
                    </p>
                    <fieldset disabled={pending || loading} className="mt-5 grid gap-4 sm:grid-cols-2">
                        <label className="text-sm font-bold">
                            Patient appointment
                            <SearchableDropdown
                                required
                                ariaLabel="Patient appointment"
                                placeholder="Choose a current appointment"
                                searchPlaceholder="Search patient or reference"
                                onSearchChange={setVisitSearch}
                                value={appointment}
                                onChange={setAppointment}
                                disabled={pending || loading}
                                options={options.visits.map((v) => ({
                                    value: String(v.id),
                                    label: [v.name, v.reference_code || v.id, v.status].join(' · '),
                                }))}
                            />
                        </label>
                        <div className="text-sm font-bold">
                            Receiving facility
                            <SearchableDropdown
                                ariaLabel="Receiving facility"
                                placeholder="Choose a receiving facility"
                                searchPlaceholder="Search facilities"
                                value={destinationFacility || facility}
                                options={options.facilities.map((f) => ({ value: String(f.id), label: f.name }))}
                                disabled={pending || loading}
                                onChange={(value) => {
                                    setReceiver('');
                                    setDestinationFacility(value);
                                    setLoading(true);
                                }}
                            />
                        </div>
                        <label className="text-sm font-bold">
                            Receiving doctor
                            <SearchableDropdown
                                required
                                ariaLabel="Receiving doctor"
                                placeholder="Choose another doctor"
                                searchPlaceholder="Search doctor or specialization"
                                value={receiver}
                                onChange={setReceiver}
                                disabled={pending || loading}
                                options={options.doctors.map((d) => ({
                                    value: String(d.id),
                                    label: [d.name, d.specialization].join(' · '),
                                }))}
                            />
                        </label>
                        <label className="text-sm font-bold sm:col-span-2">
                            Current symptoms and referral reason
                            <textarea
                                className={inputClass}
                                required
                                maxLength={5000}
                                rows={3}
                                value={symptoms}
                                onChange={(e) => setSymptoms(e.target.value)}
                            />
                        </label>
                        <label className="text-sm font-bold">
                            Currently taking medication
                            <textarea
                                className={inputClass}
                                maxLength={5000}
                                rows={3}
                                value={medications}
                                onChange={(e) => setMedications(e.target.value)}
                            />
                        </label>
                        <label className="text-sm font-bold">
                            Relevant medical history
                            <textarea
                                className={inputClass}
                                maxLength={5000}
                                rows={3}
                                value={history}
                                onChange={(e) => setHistory(e.target.value)}
                            />
                        </label>
                        <section
                            className="grid min-w-0 gap-3 sm:col-span-2"
                            aria-labelledby="referral-attachments-title"
                        >
                            <div
                                className="grid gap-3 rounded border border-dashed border-teal-300 bg-teal-50/50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    void upload(event.dataTransfer.files);
                                }}
                            >
                                <div className="space-y-1">
                                    <h3 id="referral-attachments-title" className="text-sm font-bold">
                                        Private documents
                                    </h3>
                                    <p id="referral-attachments-help" className="text-xs text-slate-600">
                                        Drag files here or choose files. Attach up to 10 documents.
                                    </p>
                                </div>
                                <input
                                    ref={attachmentInputRef}
                                    type="file"
                                    multiple
                                    hidden
                                    disabled={pending || files.length >= 10}
                                    onChange={(event) => {
                                        void upload(event.target.files);
                                        event.target.value = '';
                                    }}
                                />
                                <button
                                    type="button"
                                    className={`${actionButtonClass('secondary')} justify-self-start`}
                                    aria-describedby="referral-attachments-help"
                                    disabled={pending || files.length >= 10}
                                    onClick={() => attachmentInputRef.current?.click()}
                                >
                                    Choose files
                                </button>
                            </div>
                            <p
                                role="status"
                                className={files.length ? 'text-xs font-semibold text-slate-600' : 'sr-only'}
                            >
                                {files.length} of 10 documents attached
                            </p>
                            {files.length > 0 && (
                                <ul className="divide-y divide-slate-200 rounded border border-slate-200 bg-white">
                                    {files.map((file) => (
                                        <li
                                            key={file.id}
                                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2"
                                        >
                                            <span className="min-w-0 flex-1 break-all text-sm">{file.name}</span>
                                            <button
                                                type="button"
                                                className={actionButtonClass('dangerOutline', 'compact')}
                                                aria-label={`Remove ${file.name} from referral`}
                                                disabled={pending}
                                                onClick={() =>
                                                    setFiles((old) => old.filter((item) => item.id !== file.id))
                                                }
                                            >
                                                Remove
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                        <button className={buttonClass} type="submit">
                            {pending
                                ? sendFeedback?.tone === 'info'
                                    ? 'Sending referral…'
                                    : 'Working…'
                                : 'Send referral'}
                        </button>
                    </fieldset>
                    <div ref={sendFeedbackRef} className="mt-4">
                        {sendFeedback && (
                            <Notice
                                key={`${sendFeedback.tone}:${sendFeedback.text}`}
                                tone={sendFeedback.tone}
                                onClose={() => setSendFeedback(null)}
                            >
                                {sendFeedback.text}
                            </Notice>
                        )}
                    </div>
                </form>
            )}
            <ConfirmDialog
                isOpen={decision !== null && selected !== null}
                title={
                    decision === 'accept'
                        ? 'Accept referral?'
                        : decision === 'decline'
                          ? 'Decline referral?'
                          : 'Cancel referral?'
                }
                description={
                    decision === 'accept'
                        ? 'The named doctor can review the selected information. Once both accept, same-facility care transfers this visit. A different facility requires a separate booking and keeps the source visit as referred. Original notes are preserved.'
                        : 'This referral will not transfer the appointment.'
                }
                confirmLabel={
                    decision === 'accept'
                        ? 'Accept referral'
                        : decision === 'decline'
                          ? 'Decline referral'
                          : 'Cancel referral'
                }
                confirmDisabled={pending}
                onConfirm={() => void respond()}
                onCancel={() => {
                    if (!pending) setDecision(null);
                }}
            />
        </section>
    );
}
