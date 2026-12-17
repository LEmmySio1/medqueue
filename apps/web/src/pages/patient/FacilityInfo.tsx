import {
    IconArrowLeft,
    IconBuildingHospital,
    IconCalendarPlus,
    IconClock,
    IconMail,
    IconPhone,
    IconStethoscope,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import { LoadingState, Notice } from '../../shared/components';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';
import PatientBookingModal, { type PatientBookingContext } from './PatientBookingModal';

type FacilityInfo = {
    id: number;
    name: string;
    facilityType: string;
    address: string | null;
    cityMunicipality: string | null;
    province: string | null;
    mobileNumber: string | null;
    landlineNumber: string | null;
    emailAddress: string | null;
    openTime: string | null;
    closingTime: string | null;
    doctors: Array<{ id: number; name: string; specialization: string }>;
};

const addressFor = (facility: FacilityInfo) =>
    [facility.address, facility.cityMunicipality, facility.province].filter(Boolean).join(', ') ||
    'Location available on request';

/** Shows a patient-safe facility profile and its active doctor directory. */
export default function FacilityInfo() {
    const { facilityId } = useParams();
    const navigate = useNavigate();
    const current = session();
    const [facility, setFacility] = useState<FacilityInfo | null>(null);
    const [error, setError] = useState('');
    const [bookingContext, setBookingContext] = useState<PatientBookingContext | null>(null);

    useEffect(() => {
        if (!facilityId || !current?.token) return;
        const controller = new AbortController();
        request<{ data: FacilityInfo }>(`/patient/facilities/${facilityId}`, {
            token: current.token,
            signal: controller.signal,
        })
            .then((result) => setFacility(result.data))
            .catch((reason: Error) => {
                if (reason.name !== 'AbortError') setError(reason.message);
            });
        return () => controller.abort();
    }, [current?.token, facilityId]);

    return (
        <PatientDashboardLayout>
            <div className="space-y-6">
                <button
                    type="button"
                    onClick={() => navigate('/patient/our-network')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-bold text-teal-800 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                    <IconArrowLeft aria-hidden="true" className="size-4" /> Back to our network
                </button>
                {error ? (
                    <Notice tone="danger">{error}</Notice>
                ) : !facility ? (
                    <LoadingState label="Loading facility info" />
                ) : (
                    <>
                        <section className="overflow-hidden rounded-[1.5rem] border border-teal-950/10 bg-[radial-gradient(circle_at_top_right,#b9f3e6,transparent_32%),linear-gradient(135deg,#f4fffc,#e1f5f0)] p-6 shadow-sm sm:p-9">
                            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                                <div className="max-w-3xl">
                                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                                        Facility info
                                    </p>
                                    <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                                        {facility.name}
                                    </h1>
                                    <p className="mt-3 text-sm font-bold uppercase tracking-[.12em] text-teal-800">
                                        {facility.facilityType}
                                    </p>
                                    <p className="mt-4 text-sm leading-6 text-slate-600">{addressFor(facility)}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setBookingContext({
                                            facilityId: String(facility.id),
                                            doctorId: '',
                                            source: 'facility',
                                        })
                                    }
                                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:from-teal-800 hover:to-teal-700 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 motion-reduce:transform-none"
                                >
                                    <IconCalendarPlus aria-hidden="true" className="size-5" /> Book now
                                </button>
                            </div>
                        </section>
                        <section
                            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                            aria-label="Facility contact and hours"
                        >
                            {[
                                {
                                    icon: IconClock,
                                    label: 'Hours',
                                    value:
                                        facility.openTime && facility.closingTime
                                            ? `${facility.openTime}–${facility.closingTime}`
                                            : 'Hours available on request',
                                },
                                {
                                    icon: IconPhone,
                                    label: 'Phone',
                                    value:
                                        facility.mobileNumber ||
                                        facility.landlineNumber ||
                                        'Phone available on request',
                                },
                                {
                                    icon: IconMail,
                                    label: 'Email',
                                    value: facility.emailAddress || 'Email available on request',
                                },
                                {
                                    icon: IconBuildingHospital,
                                    label: 'Care team',
                                    value: `${facility.doctors.length} active ${facility.doctors.length === 1 ? 'doctor' : 'doctors'}`,
                                },
                            ].map(({ icon: Icon, label, value }) => (
                                <article
                                    key={label}
                                    className="rounded-2xl border border-teal-950/10 bg-white p-5 shadow-sm"
                                >
                                    <Icon aria-hidden="true" className="size-5 text-teal-700" />
                                    <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-teal-700">
                                        {label}
                                    </p>
                                    <p className="mt-1 break-words text-sm font-semibold leading-6 text-slate-800">
                                        {value}
                                    </p>
                                </article>
                            ))}
                        </section>
                        <section className="rounded-2xl border border-teal-950/10 bg-white shadow-sm">
                            <div className="border-b border-slate-100 p-6 sm:p-7">
                                <p className="font-mono text-[10px] font-bold uppercase tracking-[.16em] text-teal-700">
                                    Available care
                                </p>
                                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                                    Doctors and specializations
                                </h2>
                            </div>
                            {facility.doctors.length ? (
                                <ul className="divide-y divide-slate-100">
                                    {facility.doctors.map((doctor) => (
                                        <li
                                            key={doctor.id}
                                            className="flex items-center justify-between gap-4 px-6 py-5 sm:px-7"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-800">
                                                    <IconStethoscope aria-hidden="true" className="size-5" />
                                                </span>
                                                <p className="truncate font-bold text-slate-900">Dr. {doctor.name}</p>
                                            </div>
                                            <span className="shrink-0 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900">
                                                {doctor.specialization}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="p-6 text-sm text-slate-600">
                                    This facility has no active doctors listed yet.
                                </p>
                            )}
                        </section>
                    </>
                )}
            </div>
            {bookingContext && current && (
                <PatientBookingModal
                    token={current.token}
                    context={bookingContext}
                    onClose={() => setBookingContext(null)}
                    onBooked={() => navigate('/patient/appointments')}
                />
            )}
        </PatientDashboardLayout>
    );
}
