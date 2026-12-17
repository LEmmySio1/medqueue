import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadPdf, request, session } from '../../api';
import { LoadingState } from './LoadingState';
import { Notice } from './Notice';
import SearchableDropdown from './SearchableDropdown';

type Patient = { id: number; firstName: string; lastName: string; email: string };
type ReportScope = 'facility' | 'root';
type ReportKind =
    | 'patients'
    | 'appointments'
    | 'metrics'
    | 'directory'
    | 'medical-record'
    | 'medical-certificate'
    | 'facilities'
    | 'schedules';
type OperationalRole = 'root' | 'admin' | 'doctor' | 'nurse' | 'staff';
type Report = {
    kind: ReportKind;
    title: string;
    description: string;
    tone: string;
    clinical?: boolean;
    roles?: OperationalRole[];
};

const appointmentStatuses = ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'] as const;
const appointmentStatusOptions = [
    {
        value: '',
        label: 'All statuses',
        description: 'Include every appointment status in this report.',
        selectedDescription: '',
    },
    ...appointmentStatuses.map((status) => ({
        value: status,
        label: status.replace(/^./, (letter) => letter.toUpperCase()),
        description: `Only ${status} appointments.`,
        selectedDescription: '',
    })),
];
const facilityReports: Report[] = [
    {
        kind: 'metrics',
        title: 'Operational metrics',
        description: 'Queue volume, completed visits, and patient reach.',
        tone: 'bg-teal-700',
        roles: ['root', 'admin'],
    },
    {
        kind: 'appointments',
        title: 'Appointments',
        description: 'A dated register of appointments, clinicians, and statuses.',
        tone: 'bg-cyan-700',
        roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
    },
    {
        kind: 'patients',
        title: 'Patients',
        description: 'Patients seen at this facility and their visit counts.',
        tone: 'bg-emerald-700',
        roles: ['root', 'admin', 'doctor'],
    },
    {
        kind: 'directory',
        title: 'Care directory',
        description: 'Doctors, nurses, staff, and patients connected to this facility.',
        tone: 'bg-slate-700',
        roles: ['root', 'admin'],
    },
    {
        kind: 'medical-record',
        title: 'Medical record',
        description: 'A selected patient’s visit history and recorded care outcomes.',
        tone: 'bg-violet-700',
        clinical: true,
        roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
    },
    {
        kind: 'medical-certificate',
        title: 'Medical certificate',
        description: 'A concise certificate based on the patient’s most recent visit.',
        tone: 'bg-indigo-700',
        clinical: true,
        roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
    },
];
const rootReports: Report[] = [
    {
        kind: 'metrics',
        title: 'Network metrics',
        description: 'A network-wide snapshot of facilities, accounts, visits, and completions.',
        tone: 'bg-teal-700',
    },
    {
        kind: 'appointments',
        title: 'Appointments',
        description: 'The network appointment register with care location and status.',
        tone: 'bg-cyan-700',
    },
    {
        kind: 'patients',
        title: 'Patients',
        description: 'All patient accounts and their appointment totals.',
        tone: 'bg-emerald-700',
    },
    {
        kind: 'directory',
        title: 'Care team directory',
        description: 'Doctors, nurses, staff, and patients across the network.',
        tone: 'bg-slate-700',
    },
    {
        kind: 'facilities',
        title: 'Facilities',
        description: 'The facility register for the connected care network.',
        tone: 'bg-blue-700',
    },
    {
        kind: 'schedules',
        title: 'Doctor schedules',
        description: 'Scheduled clinical coverage across every facility.',
        tone: 'bg-amber-700',
    },
    {
        kind: 'medical-record',
        title: 'Medical record',
        description: 'A selected patient’s complete network visit history and outcomes.',
        tone: 'bg-violet-700',
        clinical: true,
    },
    {
        kind: 'medical-certificate',
        title: 'Medical certificate',
        description: 'A concise certificate based on a selected patient’s latest visit.',
        tone: 'bg-indigo-700',
        clinical: true,
    },
];
const activeFacilityId = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/** Renders protected PDF exports with scope-specific data and authorization boundaries. */
export function ReportWorkspace({ scope }: { scope: ReportScope }) {
    const current = session();
    const isRoot = scope === 'root';
    const role = current?.role as OperationalRole | undefined;
    const [facilityId, setFacilityId] = useState(activeFacilityId);
    const [patients, setPatients] = useState<Patient[]>([]);
    const [patientIds, setPatientIds] = useState<Partial<Record<ReportKind, string>>>({});
    const [loadingPatients, setLoadingPatients] = useState(isRoot);
    const [downloading, setDownloading] = useState<ReportKind | null>(null);
    const [appointmentStatus, setAppointmentStatus] = useState('');
    const [metricDates, setMetricDates] = useState({ from: '', to: '' });
    const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
    const reports = isRoot
        ? rootReports
        : facilityReports.filter((report) => role !== undefined && report.roles?.includes(role));
    const availableAppointmentStatusOptions =
        !isRoot && role === 'nurse'
            ? appointmentStatusOptions.filter((option) => ['confirmed', 'completed'].includes(option.value))
            : appointmentStatusOptions;

    useEffect(() => {
        if (isRoot) return;
        const refreshFacility = () => setFacilityId(activeFacilityId());
        window.addEventListener('focus', refreshFacility);
        return () => window.removeEventListener('focus', refreshFacility);
    }, [isRoot]);

    useEffect(() => {
        if (!current?.token || (!isRoot && !facilityId)) {
            return;
        }
        const controller = new AbortController();
        // A scope change begins a new request, so expose its pending state before the response settles.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoadingPatients(true);
        const endpoint = isRoot
            ? '/root/patients?page=1&pageSize=100'
            : `/admin/directory/patients?${new URLSearchParams({ facilityId, page: '1', pageSize: '100', search: '' })}`;
        request<{ data: { rows: Patient[] } }>(endpoint, { token: current.token, signal: controller.signal })
            .then((result) => setPatients(result.data.rows))
            .catch((error: Error) => {
                if (error.name !== 'AbortError')
                    setNotice({ tone: 'danger', message: 'Patient choices could not be loaded.' });
            })
            .finally(() => setLoadingPatients(false));
        return () => controller.abort();
    }, [current?.token, facilityId, isRoot]);

    const download = async (kind: ReportKind, patientId?: string) => {
        if (!current?.token || (!isRoot && !facilityId)) {
            setNotice({
                tone: 'danger',
                message: 'Choose an authorized facility from the sidebar before downloading a report.',
            });
            return;
        }
        if (['medical-record', 'medical-certificate'].includes(kind) && !patientId) {
            setNotice({ tone: 'danger', message: 'Choose a patient before downloading a medical report.' });
            return;
        }
        setDownloading(kind);
        setNotice(null);
        try {
            const filters =
                kind === 'appointments'
                    ? appointmentStatus
                        ? { status: appointmentStatus }
                        : {}
                    : kind === 'metrics'
                      ? Object.fromEntries(Object.entries(metricDates).filter(([, value]) => value))
                      : {};
            const query = new URLSearchParams({
                ...(!isRoot ? { facilityId } : {}),
                ...(patientId ? { patientId } : {}),
                ...filters,
            });
            const file = await downloadPdf(
                isRoot ? `/root/reports/${kind}${query.size ? `?${query}` : ''}` : `/admin/reports/${kind}?${query}`,
                current.token,
            );
            const url = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = url;
            link.download = isRoot ? `${kind}-network-report.pdf` : `${kind}.pdf`;
            link.click();
            URL.revokeObjectURL(url);
            setNotice({
                tone: 'success',
                message: isRoot ? 'Your network PDF report is downloading.' : 'Your PDF report is downloading.',
            });
        } catch (error) {
            setNotice({ tone: 'danger', message: error instanceof Error ? error.message : 'Report download failed.' });
        } finally {
            setDownloading(null);
        }
    };

    return (
        <main className="w-full">
            <section className="portal-page-header">
                <div className={isRoot ? 'portal-page-header-content' : 'p-6 sm:p-8'}>
                    <p className="font-mono text-xs font-medium uppercase tracking-[.18em] text-teal-700">
                        {isRoot ? 'Network Reports' : 'Facility print room'}
                    </p>
                    <h1
                        className={
                            isRoot
                                ? 'mt-1 text-3xl font-extrabold'
                                : 'mt-2 text-balance text-3xl font-extrabold text-slate-900 sm:text-4xl'
                        }
                    >
                        {isRoot ? 'Network reporting, with protected access.' : 'Secure reports for daily operations.'}
                    </h1>
                    <p
                        className={
                            isRoot
                                ? 'mt-2 max-w-2xl text-sm text-slate-500'
                                : 'mt-3 max-w-2xl text-pretty text-sm leading-6 text-slate-600'
                        }
                    >
                        {isRoot
                            ? 'Generate protected PDF exports without changing facility context. Each request is authorized for root access by the API, and private downloads are generated on demand rather than stored.'
                            : 'Generate private PDF exports from the active facility. Each download is authorized again by the API.'}
                    </p>
                </div>
            </section>
            {notice && (
                <div className="mt-6" aria-live="polite">
                    <Notice tone={notice.tone}>{notice.message}</Notice>
                </div>
            )}
            <section className="mt-6" aria-labelledby="available-reports">
                <div className={isRoot ? '' : 'flex items-baseline justify-between gap-4'}>
                    <div>
                        <p className="font-mono text-xs font-medium uppercase tracking-[.16em] text-clinical">
                            {isRoot ? 'Network exports' : 'Available exports'}
                        </p>
                        <h2 id="available-reports" className="mt-1 text-balance text-2xl font-extrabold text-teal-950">
                            Available reports
                        </h2>
                    </div>
                    {!isRoot && <p className="text-xs text-slate-500">PDF · Private download</p>}
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <Link
                        to={isRoot ? '/root/tools/files' : '/tools/files'}
                        className="group relative flex min-h-72 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        <div className="absolute inset-x-0 top-0 h-1 bg-sky-700" />
                        <span className="pt-2 font-mono text-xs font-bold uppercase tracking-[.12em] text-slate-500">
                            {isRoot ? 'Workspace · Root only' : 'Workspace'}
                        </span>
                        <h3 className="mt-5 text-lg font-extrabold text-teal-950">File Manager</h3>
                        <p className="mt-2 text-pretty text-sm leading-6 text-slate-600">
                            {isRoot
                                ? 'Review, manage, and securely share files across the connected care network.'
                                : 'Upload, organize, and securely share the files used in facility operations.'}
                        </p>
                        <span className="mt-auto inline-flex min-h-10 w-full items-center justify-center rounded bg-sky-700 px-4 text-sm font-extrabold text-white group-hover:bg-sky-800">
                            Open File Manager
                        </span>
                    </Link>
                    {reports.map((report) => {
                        const patientId = patientIds[report.kind] ?? '';
                        const requiresPatient = report.clinical && !patientId;
                        const requiresAppointmentStatus =
                            !isRoot &&
                            role === 'nurse' &&
                            report.kind === 'appointments' &&
                            !['confirmed', 'completed'].includes(appointmentStatus);
                        const disabled =
                            downloading !== null ||
                            requiresPatient ||
                            requiresAppointmentStatus ||
                            (!isRoot && !facilityId);
                        return (
                            <article
                                key={report.kind}
                                className="report-card group relative flex min-h-72 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                            >
                                <div className={`report-card__tone absolute inset-x-0 top-0 h-1 ${report.tone}`} />
                                {isRoot ? (
                                    <span className="pt-2 font-mono text-xs font-bold uppercase tracking-[.12em] text-slate-500">
                                        PDF · Root only
                                    </span>
                                ) : (
                                    <div className="flex items-start justify-between gap-3 pt-2">
                                        <span className="font-mono text-xs font-bold uppercase tracking-[.12em] text-slate-500">
                                            PDF
                                        </span>
                                        {report.clinical && (
                                            <span className="rounded bg-violet-50 px-2 py-1 text-[11px] font-bold text-violet-800">
                                                Clinical report
                                            </span>
                                        )}
                                    </div>
                                )}
                                <h3 className="mt-5 text-lg font-extrabold text-teal-950">{report.title}</h3>
                                <p className="mt-2 text-pretty text-sm leading-6 text-slate-600">
                                    {report.description}
                                </p>
                                {report.kind === 'appointments' && (
                                    <div className={isRoot ? 'mt-5' : 'mt-5 mb-4 border-t border-slate-100 pt-4'}>
                                        <p
                                            className={
                                                isRoot
                                                    ? 'text-xs font-bold text-slate-700'
                                                    : 'mb-2 text-xs font-bold text-slate-700'
                                            }
                                        >
                                            Appointment status
                                        </p>
                                        <SearchableDropdown
                                            options={availableAppointmentStatusOptions}
                                            value={appointmentStatus}
                                            onChange={setAppointmentStatus}
                                            placeholder={
                                                !isRoot && role === 'nurse'
                                                    ? 'Choose a permitted status'
                                                    : 'All statuses'
                                            }
                                            searchPlaceholder="Search statuses"
                                            ariaLabel="Choose an appointment status for this report"
                                        />
                                    </div>
                                )}
                                {report.kind === 'metrics' && (
                                    <fieldset
                                        className={
                                            isRoot
                                                ? 'mt-5 grid grid-cols-2 gap-2 mb-4'
                                                : 'mt-5 grid grid-cols-2 gap-2 mb-3 border-t border-slate-100 pt-4'
                                        }
                                    >
                                        {(['from', 'to'] as const).map((field) => (
                                            <label
                                                key={field}
                                                className={
                                                    isRoot
                                                        ? 'text-xs font-bold text-slate-600'
                                                        : 'mb-2 text-xs font-bold text-slate-700'
                                                }
                                            >
                                                {field === 'from' ? 'From' : 'To'}
                                                <input
                                                    type="date"
                                                    value={metricDates[field]}
                                                    onChange={(event) =>
                                                        setMetricDates((dates) => ({
                                                            ...dates,
                                                            [field]: event.target.value,
                                                        }))
                                                    }
                                                    className="mt-1 w-full"
                                                />
                                            </label>
                                        ))}
                                    </fieldset>
                                )}
                                {['directory', 'patients'].includes(report.kind) && (
                                    <p className="mt-5 text-xs font-medium text-slate-500">
                                        {isRoot
                                            ? 'Includes all network facilities.'
                                            : 'Filtered to the active facility.'}
                                    </p>
                                )}
                                {report.clinical && (
                                    <div className="mt-5 border-t border-slate-100 pt-4 mb-4">
                                        <p className="mb-2 text-xs font-bold text-slate-700">Patient for this report</p>
                                        {loadingPatients ? (
                                            <LoadingState label="Loading patients" />
                                        ) : (
                                            <SearchableDropdown
                                                options={patients.map((patient) => ({
                                                    value: String(patient.id),
                                                    label: `${patient.firstName} ${patient.lastName}`,
                                                    description: patient.email,
                                                    selectedDescription: '',
                                                }))}
                                                value={patientId}
                                                onChange={(value) =>
                                                    setPatientIds((currentIds) => ({
                                                        ...currentIds,
                                                        [report.kind]: value,
                                                    }))
                                                }
                                                placeholder="Choose a patient"
                                                searchPlaceholder="Search patients"
                                                ariaLabel={`Choose a patient for the ${report.title.toLowerCase()}`}
                                            />
                                        )}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => download(report.kind, patientId)}
                                    className="mt-auto inline-flex min-h-10 w-full items-center justify-center rounded bg-teal-700 px-4 text-sm font-extrabold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                                    disabled={disabled}
                                    title={
                                        requiresPatient
                                            ? 'Choose a patient first.'
                                            : requiresAppointmentStatus
                                              ? 'Nurses can download confirmed or completed appointment reports only.'
                                              : undefined
                                    }
                                >
                                    {downloading === report.kind
                                        ? 'Preparing PDF…'
                                        : requiresPatient
                                          ? 'Choose patient to download'
                                          : requiresAppointmentStatus
                                            ? 'Choose confirmed or completed'
                                            : 'Download PDF'}
                                </button>
                            </article>
                        );
                    })}
                </div>
            </section>
        </main>
    );
}
