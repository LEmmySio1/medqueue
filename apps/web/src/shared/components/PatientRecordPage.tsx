import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { downloadPdf, request, session } from '../../api';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
import SearchableDropdown from './SearchableDropdown';
import { PatientRecordHeader } from './PatientRecordHeader';
import { RecordDetailSection } from './RecordDetailGrid';
import { MarkdownContent } from './MarkdownContent';

/**
 * Defines the row type.
 * @example
 * const value: Row = undefined as Row;
 */

type Row = Record<string, unknown>;

/**
 * Defines the consultation type.
 * @example
 * const value: Consultation = undefined as Consultation;
 */

type Consultation = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents reference Code.
     * @type {string}
     * @example
     * referenceCode: undefined
     */

    referenceCode: string;

    /**
     * Represents status.
     * @type {string}
     * @example
     * status: undefined
     */

    status: string;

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
     * Represents facility Id.
     * @type {number | undefined}
     * @example
     * facilityId: undefined
     */

    facilityId?: number;

    /**
     * Represents facility Name.
     * @type {string}
     * @example
     * facilityName: undefined
     */

    facilityName: string;

    /**
     * Represents doctor Id.
     * @type {number | undefined}
     * @example
     * doctorId: undefined
     */

    doctorId?: number;

    /**
     * Represents doctor.
     * @type {string}
     * @example
     * doctor: undefined
     */

    doctor: string;

    /**
     * Represents specialization.
     * @type {string}
     * @example
     * specialization: undefined
     */

    specialization: string;

    /**
     * Represents has Outcome.
     * @type {boolean}
     * @example
     * hasOutcome: undefined
     */

    hasOutcome: boolean;
};

/**
 * Defines the option type.
 * @example
 * const value: Option = undefined as Option;
 */

type Option = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */
    id: number;
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */
    name: string;
};

/**
 * Defines the consultation Data type.
 * @example
 * const value: ConsultationData = undefined as ConsultationData;
 */

type ConsultationData = {
    /**
     * Represents appointments.
     * @type {Consultation[]}
     * @example
     * appointments: undefined
     */
    appointments: Consultation[];
    /**
     * Represents facilities.
     * @type {Option[] | undefined}
     * @example
     * facilities: undefined
     */
    facilities?: Option[];
    /**
     * Represents doctors.
     * @type {Option[] | undefined}
     * @example
     * doctors: undefined
     */
    doctors?: Option[];
};

/**
 * Defines the outcome type.
 * @example
 * const value: Outcome = undefined as Outcome;
 */

type Outcome = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */
    id: number;
    /**
     * Represents diagnosis.
     * @type {string | null}
     * @example
     * diagnosis: undefined
     */
    diagnosis: string | null;
    /**
     * Represents prescription.
     * @type {string | null}
     * @example
     * prescription: undefined
     */
    prescription: string | null;
};

/**
 * Defines the scope type.
 * @example
 * const value: Scope = undefined as Scope;
 */

type Scope = 'root' | 'admin';

/**
 * Defines the filters type.
 * @example
 * const value: Filters = undefined as Filters;
 */

type Filters = {
    /**
     * Represents facility Id.
     * @type {string}
     * @example
     * facilityId: undefined
     */
    facilityId: string;
    /**
     * Represents doctor Id.
     * @type {string}
     * @example
     * doctorId: undefined
     */
    doctorId: string;
    /**
     * Represents date From.
     * @type {string}
     * @example
     * dateFrom: undefined
     */
    dateFrom: string;
    /**
     * Represents date To.
     * @type {string}
     * @example
     * dateTo: undefined
     */
    dateTo: string;
    status: string;
};

/**
 * Performs the status Class operation.
 * @param status - string, used as input for status.
 * @returns (status: string) => "border-emerald-200 bg-emerald-50 text-emerald-800" | "border-red-200 bg-red-50 text-red-800" | "border-sky-200 bg-sky-50 text-sky-800" | "border-teal-200 bg-teal-50 text-teal-800" | "border-amber-200 bg-amber-50 text-amber-800", the result of the operation.
 * @example
 * statusClass()
 */

const statusClass = (status: string) => {
    /**
     * Stores tone for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const tone = value;
     */

    const tone = status.toLowerCase();
    if (tone === 'completed') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (tone === 'cancelled') return 'border-red-200 bg-red-50 text-red-800';
    if (tone === 'ongoing') return 'border-sky-200 bg-sky-50 text-sky-800';
    if (tone === 'confirmed') return 'border-teal-200 bg-teal-50 text-teal-800';
    return 'border-amber-200 bg-amber-50 text-amber-800';
};

/** Presents an authorized patient as a filterable longitudinal medical record instead of a transient dialog. */
export function PatientRecordPage({
    scope,
}: {
    /**
     * Represents scope.
     * @type {Scope}
     * @example
     * scope: undefined
     */
    scope: Scope;
}) {
    /**
     * Stores { patient Id = '' } for the current UI state or rendering flow.
     * @type {Readonly<import('react-router-dom').Params<string>>}
     * @example
     * const { patientId = '' } = value;
     */

    const { patientId = '' } = useParams();

    /**
     * Stores [record, set Record] for the current UI state or rendering flow.
     * @type {[Row | null, import('react').Dispatch<import('react').SetStateAction<Row | null>>]}
     * @example
     * const [record, setRecord] = value;
     */

    const [record, setRecord] = useState<Row | null>(null);

    /**
     * Stores [sensitive, set Sensitive] for the current UI state or rendering flow.
     * @type {[Row | null, import('react').Dispatch<import('react').SetStateAction<Row | null>>]}
     * @example
     * const [sensitive, setSensitive] = value;
     */

    const [sensitive, setSensitive] = useState<Row | null>(null);

    /**
     * Stores [consultations, set Consultations] for the current UI state or rendering flow.
     * @type {[ConsultationData, import('react').Dispatch<import('react').SetStateAction<ConsultationData>>]}
     * @example
     * const [consultations, setConsultations] = value;
     */

    const [consultations, setConsultations] = useState<ConsultationData>({ appointments: [] });

    /**
     * Stores [outcomes, set Outcomes] for the current UI state or rendering flow.
     * @type {[Record<number, Outcome>, import('react').Dispatch<import('react').SetStateAction<Record<number, Outcome>>>]}
     * @example
     * const [outcomes, setOutcomes] = value;
     */

    const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({});

    /**
     * Stores [show Sensitive, set Show Sensitive] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [showSensitive, setShowSensitive] = value;
     */

    const [showSensitive, setShowSensitive] = useState(false);

    /**
     * Stores [revealed Outcome Id, set Revealed Outcome Id] for the current UI state or rendering flow.
     * @type {[number | null, import('react').Dispatch<import('react').SetStateAction<number | null>>]}
     * @example
     * const [revealedOutcomeId, setRevealedOutcomeId] = value;
     */

    const [revealedOutcomeId, setRevealedOutcomeId] = useState<number | null>(null);

    /**
     * Stores [filters, set Filters] for the current UI state or rendering flow.
     * @type {[Filters, import('react').Dispatch<import('react').SetStateAction<Filters>>]}
     * @example
     * const [filters, setFilters] = value;
     */

    const [filters, setFilters] = useState<Filters>({
        facilityId: '',
        doctorId: '',
        dateFrom: '',
        dateTo: '',
        status: '',
    });

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);

    /**
     * Stores [error, set Error] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState('');

    /**
     * Stores facility Id for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const facilityId = value;
     */

    const facilityId = sessionStorage.getItem('medqueue_active_facility') ?? '';

    /**
     * Stores base for the current UI state or rendering flow.
     * @type {'/root/patients' | '/admin/patients'}
     * @example
     * const base = value;
     */

    const base = scope === 'root' ? '/root/patients' : '/admin/patients';

    /**
     * Stores query for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const query = value;
     */

    const query = useMemo(() => {
        /**
         * Stores values for the current UI state or rendering flow.
         * @type {URLSearchParams}
         * @example
         * const values = value;
         */

        const values = new URLSearchParams({
            ...(scope === 'admin' ? { facilityId } : { facilityId: filters.facilityId }),
            doctorId: filters.doctorId,
            dateFrom: filters.dateFrom,
            dateTo: filters.dateTo,
            status: filters.status,
        });
        return values.toString();
    }, [facilityId, filters, scope]);

    /**
     * Stores request Query for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const requestQuery = value;
     */

    const requestQuery = query ? `?${query}` : '';

    /**
     * Stores return Path for the current UI state or rendering flow.
     * @type {'/root/patients' | '/patients'}
     * @example
     * const returnPath = value;
     */

    const returnPath = scope === 'root' ? '/root/patients' : '/patients';

    /**
     * Stores scope Label for the current UI state or rendering flow.
     * @type {'Network Patient Record' | 'Facility Patient Record'}
     * @example
     * const scopeLabel = value;
     */

    const scopeLabel = scope === 'root' ? 'Network Patient Record' : 'Facility Patient Record';

    useEffect(() => {
        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();
        setLoading(true);
        setError('');
        Promise.all([
            request<{
                /**
                 * Represents data.
                 * @type {Row}
                 * @example
                 * data: undefined
                 */
                data: Row;
            }>(`${base}/${patientId}${scope === 'admin' ? `?facilityId=${encodeURIComponent(facilityId)}` : ''}`, {
                token: session()?.token,
                signal: controller.signal,
            }),
            request<{
                /**
                 * Represents data.
                 * @type {ConsultationData}
                 * @example
                 * data: undefined
                 */
                data: ConsultationData;
            }>(`${base}/${patientId}/consultations${requestQuery}`, {
                token: session()?.token,
                signal: controller.signal,
            }),
        ])
            .then(([details, history]) => {
                setRecord(details.data);
                setConsultations(history.data);
            })
            .catch((cause: Error) => {
                if (!controller.signal.aborted) setError(cause.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [base, facilityId, patientId, requestQuery, scope]);

    useEffect(() => {
        if (!showSensitive) {
            setSensitive(null);
            return;
        }

        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();

        /**
         * Stores detail Query for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const detailQuery = value;
         */

        const detailQuery = scope === 'admin' ? `?facilityId=${encodeURIComponent(facilityId)}&full=true` : '';
        request<{
            /**
             * Represents data.
             * @type {Row}
             * @example
             * data: undefined
             */
            data: Row;
        }>(scope === 'root' ? `${base}/${patientId}/sensitive` : `${base}/${patientId}${detailQuery}`, {
            token: session()?.token,
            signal: controller.signal,
        })
            .then((response) => setSensitive(response.data))
            .catch((cause: Error) => !controller.signal.aborted && setError(cause.message));
        return () => controller.abort();
    }, [base, facilityId, patientId, scope, showSensitive]);

    useEffect(() => {
        if (revealedOutcomeId === null) return;

        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();

        /**
         * Stores outcome Query for the current UI state or rendering flow.
         * @type {URLSearchParams}
         * @example
         * const outcomeQuery = value;
         */

        const outcomeQuery = new URLSearchParams(query);
        outcomeQuery.set('appointmentId', String(revealedOutcomeId));
        request<{
            /**
             * Represents data.
             * @type {Outcome[]}
             * @example
             * data: undefined
             */
            data: Outcome[];
        }>(`${base}/${patientId}/consultations/sensitive?${outcomeQuery}`, {
            token: session()?.token,
            signal: controller.signal,
        })
            .then((response) => {
                /**
                 * Stores outcome for the current UI state or rendering flow.
                 * @type {Outcome | undefined}
                 * @example
                 * const outcome = value;
                 */

                const outcome = response.data.find((item) => item.id === revealedOutcomeId);
                if (outcome) setOutcomes((current) => ({ ...current, [outcome.id]: outcome }));
            })
            .catch((cause: Error) => !controller.signal.aborted && setError(cause.message));
        return () => controller.abort();
    }, [base, patientId, query, revealedOutcomeId]);

    /**
     * Stores overview for the current UI state or rendering flow.
     * @type {({ label: string; value: number; } | { label: string; value: string; })[]}
     * @example
     * const overview = value;
     */

    const overview = useMemo(() => {
        /**
         * Stores counts for the current UI state or rendering flow.
         * @type {Record<string, number> | undefined}
         * @example
         * const counts = value;
         */

        const counts = record?.counts as Record<string, number> | undefined;
        if (counts) return Object.entries(counts).map(([label, value]) => ({ label, value }));
        return [
            { label: 'Visits', value: Number(record?.appointmentCount ?? 0) },
            {
                label: 'Last appointment',
                value: record?.lastAppointmentDate ? formatDisplayDate(String(record.lastAppointmentDate)) : 'None',
            },
        ];
    }, [record]);

    /**
     * Stores patient Name for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const patientName = value;
     */

    const patientName = `${String(record?.firstName ?? '—')} ${String(record?.lastName ?? '')}`.trim();

    /**
     * Stores sensitive Items for the current UI state or rendering flow.
     * @type {{ label: string; value: string; fullWidth: boolean; }[]}
     * @example
     * const sensitiveItems = value;
     */

    const sensitiveItems = sensitive
        ? Object.entries(sensitive)
              .filter(
                  ([key]) => !['id', 'firstName', 'lastName', 'appointmentCount', 'lastAppointmentDate'].includes(key),
              )
              .map(([key, value]) => ({
                  label: key.replaceAll(/([A-Z])/g, ' $1'),
                  value: key === 'dateOfBirth' && value ? formatDisplayDate(String(value)) : String(value ?? '—'),
                  fullWidth: ['address', 'email', 'emailAddress'].includes(key),
              }))
        : [];

    /**
     * Performs the update Filter operation.
     * @param key - keyof Filters, used as input for key.
     * @param value - string, used as input for value.
     * @returns (key: keyof Filters, value: string) => void, the result of the operation.
     * @example
     * updateFilter()
     */

    const updateFilter = (key: keyof Filters, value: string) => {
        setFilters((current) => ({ ...current, [key]: value }));
        setRevealedOutcomeId(null);
    };

    const downloadVisitReport = async (appointmentId: number) => {
        const current = session();
        if (!current?.token) return;
        const endpoint =
            scope === 'root'
                ? `/root/patients/${patientId}/consultations/${appointmentId}/report`
                : `/admin/patients/${patientId}/consultations/${appointmentId}/report?${new URLSearchParams({ facilityId })}`;
        try {
            const file = await downloadPdf(endpoint, current.token);
            const url = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = url;
            link.download = `care-visit-${appointmentId}.pdf`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to download the care visit report.');
        }
    };

    return (
        <main className="w-full space-y-6 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                    to={returnPath}
                    className="inline-flex min-h-10 items-center rounded border border-slate-700 bg-slate-700 px-3 text-sm font-bold text-white hover:border-slate-800 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                >
                    ← Back to patients
                </Link>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-700">
                    Read-only medical record
                </p>
            </div>
            {error && (
                <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    {error}
                </p>
            )}
            {loading && (
                <p role="status" className="rounded border border-slate-200 bg-white p-8 text-center text-slate-500">
                    Loading patient record…
                </p>
            )}
            {record && (
                <>
                    <PatientRecordHeader
                        context={scopeLabel}
                        name={patientName}
                        patientId={String(record.id ?? patientId)}
                    />
                    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Care overview">
                        {overview.map(({ label, value }) => (
                            <div
                                key={label}
                                className="rounded border border-slate-200 border-l-4 border-l-teal-600 bg-white p-5 shadow-sm"
                            >
                                <p className="font-mono text-[10px] font-medium uppercase tracking-[.14em] text-slate-500">
                                    {label}
                                </p>
                                <p className="mt-2 text-3xl font-extrabold tabular-nums text-teal-950">
                                    {String(value)}
                                </p>
                            </div>
                        ))}
                    </section>
                    <RecordDetailSection eyebrow="Protected identity" title="Demographics and contact">
                        <div className="rounded border border-amber-200 bg-amber-50 p-4">
                            <p className="text-sm leading-6 text-amber-950">
                                Personal information is hidden until explicitly requested in this authorized record.
                            </p>
                            <button
                                type="button"
                                aria-expanded={showSensitive}
                                onClick={() => setShowSensitive((value) => !value)}
                                className="mt-3 min-h-10 rounded border border-amber-700 bg-amber-700 px-3 text-xs font-bold text-white hover:border-amber-800 hover:bg-amber-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                {showSensitive ? 'Hide sensitive data' : 'Show sensitive data'}
                            </button>
                        </div>
                        {showSensitive && (
                            <div className="mt-4">
                                {sensitive ? (
                                    <MedicalRecordFields items={sensitiveItems} />
                                ) : (
                                    <p role="status" className="text-sm text-slate-500">
                                        Loading sensitive data…
                                    </p>
                                )}
                            </div>
                        )}
                    </RecordDetailSection>
                    <RecordDetailSection eyebrow="Encounter register" title="Care timeline">
                        <div className="rounded border border-amber-200 bg-amber-50 p-4">
                            <p className="text-sm leading-6 text-amber-950">
                                Diagnoses and prescriptions require an explicit disclosure and stay within this
                                authorized view.
                            </p>
                        </div>
                        <div
                            className={`mt-4 grid gap-4 ${scope === 'root' ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'}`}
                        >
                            {scope === 'root' && (
                                <div>
                                    <p className="mb-1 text-xs font-bold text-slate-600">Facility</p>
                                    <SearchableDropdown
                                        ariaLabel="Filter care timeline by facility"
                                        value={filters.facilityId}
                                        onChange={(value) => updateFilter('facilityId', value)}
                                        placeholder="All facilities"
                                        searchPlaceholder="Search facilities"
                                        options={[
                                            { value: '', label: 'All facilities' },
                                            ...(consultations.facilities ?? []).map((option) => ({
                                                value: String(option.id),
                                                label: option.name,
                                            })),
                                        ]}
                                    />
                                </div>
                            )}
                            <div>
                                <p className="mb-1 text-xs font-bold text-slate-600">Doctor</p>
                                <SearchableDropdown
                                    ariaLabel="Filter care timeline by doctor"
                                    value={filters.doctorId}
                                    onChange={(value) => updateFilter('doctorId', value)}
                                    placeholder="All doctors"
                                    searchPlaceholder="Search doctors"
                                    options={[
                                        { value: '', label: 'All doctors' },
                                        ...(consultations.doctors ?? []).map((option) => ({
                                            value: String(option.id),
                                            label: option.name,
                                        })),
                                    ]}
                                />
                            </div>
                            <div>
                                <p className="mb-1 text-xs font-bold text-slate-600">Status</p>
                                <SearchableDropdown
                                    ariaLabel="Filter care timeline by status"
                                    value={filters.status}
                                    onChange={(value) => updateFilter('status', value)}
                                    placeholder="All statuses"
                                    searchPlaceholder="Search statuses"
                                    options={[
                                        { value: '', label: 'All statuses' },
                                        ...[
                                            'pending',
                                            'confirmed',
                                            'ongoing',
                                            'completed',
                                            'cancelled',
                                            'referred',
                                        ].map((value) => ({
                                            value,
                                            label: value[0].toUpperCase() + value.slice(1),
                                        })),
                                    ]}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600">
                                    From date
                                    <input
                                        type="date"
                                        value={filters.dateFrom}
                                        max={filters.dateTo || undefined}
                                        onChange={(event) => updateFilter('dateFrom', event.target.value)}
                                        className="mt-1.5 min-h-11 w-full rounded border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800 shadow-sm focus:border-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-800/10"
                                    />
                                </label>
                                <label className="block text-xs font-bold text-slate-600">
                                    To date
                                    <input
                                        type="date"
                                        value={filters.dateTo}
                                        min={filters.dateFrom || undefined}
                                        onChange={(event) => updateFilter('dateTo', event.target.value)}
                                        className="mt-1.5 min-h-11 w-full rounded border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800 shadow-sm focus:border-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-800/10"
                                    />
                                </label>
                            </div>
                        </div>
                        {consultations.appointments.length ? (
                            <ol className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {consultations.appointments.map((appointment) => (
                                    <li
                                        key={appointment.id}
                                        className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-slate-200 border-l-2 border-l-transparent bg-white shadow-sm transition-colors hover:border-l-teal-500 hover:bg-teal-50/40"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
                                            <div>
                                                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-teal-700">
                                                    Encounter reference
                                                </p>
                                                <p className="mt-1 text-sm font-bold text-teal-800">
                                                    {appointment.referenceCode}
                                                </p>
                                                <p className="mt-1 text-xs text-slate-600">
                                                    {formatDisplayDate(appointment.appointmentDate)}
                                                    {appointment.appointmentTime
                                                        ? ` · ${formatDisplayTime(appointment.appointmentTime)}`
                                                        : ''}
                                                </p>
                                            </div>
                                            <span
                                                className={`rounded border px-2 py-1 text-xs font-bold capitalize ${statusClass(appointment.status)}`}
                                            >
                                                {appointment.status}
                                            </span>
                                        </div>
                                        <div className="grid flex-1 gap-4 p-4">
                                            <div>
                                                <p className="text-xs font-semibold text-slate-500">Care team</p>
                                                <p className="mt-1 text-sm font-medium text-slate-900">
                                                    {appointment.doctor}
                                                </p>
                                                <p className="text-xs text-slate-600">{appointment.specialization}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs font-semibold text-slate-500">Facility</p>
                                                <p className="mt-1 text-sm text-slate-900">
                                                    {appointment.facilityName}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="border-t border-slate-100 px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => void downloadVisitReport(appointment.id)}
                                                className="min-h-10 rounded border border-teal-700 bg-teal-700 px-3 text-xs font-bold text-white hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                            >
                                                Download PDF
                                            </button>
                                        </div>
                                        {appointment.hasOutcome &&
                                            (() => {
                                                /**
                                                 * Stores is Revealed for the current UI state or rendering flow.
                                                 * @type {boolean}
                                                 * @example
                                                 * const isRevealed = value;
                                                 */

                                                const isRevealed = revealedOutcomeId === appointment.id;

                                                /**
                                                 * Stores outcome Id for the current UI state or rendering flow.
                                                 * @type {string}
                                                 * @example
                                                 * const outcomeId = value;
                                                 */

                                                const outcomeId = `clinical-outcome-${appointment.id}`;
                                                return (
                                                    <div className="border-t border-slate-100 p-4">
                                                        <button
                                                            type="button"
                                                            aria-expanded={isRevealed}
                                                            aria-controls={outcomeId}
                                                            onClick={() =>
                                                                setRevealedOutcomeId(isRevealed ? null : appointment.id)
                                                            }
                                                            className="min-h-10 rounded border border-amber-700 bg-amber-700 px-3 text-xs font-bold text-white hover:border-amber-800 hover:bg-amber-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                                        >
                                                            {isRevealed
                                                                ? 'Hide Clinical Outcome'
                                                                : 'Show Clinical Outcome'}
                                                        </button>
                                                        {isRevealed && (
                                                            <div
                                                                id={outcomeId}
                                                                className="mt-4 grid gap-4 border-t border-slate-100 pt-4"
                                                            >
                                                                <div>
                                                                    <p className="text-xs font-semibold text-slate-500">
                                                                        Diagnosis
                                                                    </p>
                                                                    <MarkdownContent
                                                                        className="mt-1"
                                                                        value={
                                                                            outcomes[appointment.id]?.diagnosis ??
                                                                            'Loading clinical outcome…'
                                                                        }
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <p className="text-xs font-semibold text-slate-500">
                                                                        Prescription
                                                                    </p>
                                                                    <MarkdownContent
                                                                        className="mt-1"
                                                                        value={
                                                                            outcomes[appointment.id]?.prescription ??
                                                                            'Loading clinical outcome…'
                                                                        }
                                                                    />
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="mt-5 rounded border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
                                No consultations match these filters.
                            </p>
                        )}
                    </RecordDetailSection>
                </>
            )}
        </main>
    );
}

function MedicalRecordFields({ items }: { items: Array<{ label: string; value: ReactNode; fullWidth?: boolean }> }) {
    return (
        <dl className="grid gap-x-8 sm:grid-cols-2">
            {items.map(({ label, value, fullWidth }) => (
                <div key={label} className={`py-3 ${fullWidth ? 'sm:col-span-2' : ''}`}>
                    <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                    <dd className="mt-1 break-words text-sm font-semibold leading-6 text-slate-900">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
