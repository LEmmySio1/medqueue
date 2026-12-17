import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import NetworkFacilityCards, { type NetworkFacility } from '../../shared/components/NetworkFacilityCards';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';
import PatientBookingModal, { type PatientBookingContext } from '../patient/PatientBookingModal';

/** Shows active facilities and their available care disciplines to public visitors. */
export default function OurNetwork() {
    const navigate = useNavigate();
    const current = session();
    const isPatient = current?.role.toLowerCase() === 'patient';
    const [patientCity, setPatientCity] = useState('');
    const [bookingContext, setBookingContext] = useState<PatientBookingContext | null>(null);

    useEffect(() => {
        if (!isPatient || !current?.token) return;
        request<{ data: { cityMunicipality?: string | null } }>('/profile/mine', { token: current.token })
            .then((result) => setPatientCity(result.data.cityMunicipality?.trim() ?? ''))
            .catch(() => setPatientCity(''));
    }, [current?.token, isPatient]);

    const bookFacility = (facility: NetworkFacility) =>
        setBookingContext({ facilityId: String(facility.id), doctorId: '', source: 'facility' });

    return (
        <PublicPortalLayout>
            <main
                className="mx-auto w-full max-w-7xl flex-1 px-6 py-12 sm:px-10 sm:py-16 lg:px-12"
                aria-labelledby="network-heading"
            >
                <section className="rounded-[1.5rem] border border-teal-950/10 bg-[radial-gradient(circle_at_top_right,#b9f3e6,transparent_32%),linear-gradient(135deg,#f4fffc,#e1f5f0)] px-6 py-10 shadow-sm sm:px-10">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Connected care</p>
                    <h1
                        id="network-heading"
                        className="mt-3 text-4xl font-extrabold tracking-tight text-teal-950 sm:text-5xl"
                    >
                        Our network
                    </h1>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                        Explore the active facilities in MedQueue Flow, the clinicians who serve them, and the care
                        specialties they support.
                    </p>
                </section>
                <section className="mt-8" aria-label="Active facilities">
                    <NetworkFacilityCards
                        patientCity={isPatient ? patientCity : undefined}
                        onBook={isPatient ? bookFacility : undefined}
                        onViewFacility={
                            isPatient
                                ? (facility) => navigate(`/patient/our-network/facility/${facility.id}`)
                                : (facility) => navigate(`/our-network/facility/${facility.id}`)
                        }
                    />
                </section>
            </main>
            {isPatient && bookingContext && current && (
                <PatientBookingModal
                    token={current.token}
                    context={bookingContext}
                    onClose={() => setBookingContext(null)}
                    onBooked={() => navigate('/patient/appointments')}
                />
            )}
        </PublicPortalLayout>
    );
}
