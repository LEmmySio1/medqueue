import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import NetworkFacilityCards, { type NetworkFacility } from '../../shared/components/NetworkFacilityCards';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';
import PatientBookingModal, { type PatientBookingContext } from './PatientBookingModal';

/** Shows the patient network, prioritizing facilities in the patient's city and enabling booking. */
export default function OurNetwork() {
    const navigate = useNavigate();
    const current = session();
    const token = current?.token ?? '';
    const [patientCity, setPatientCity] = useState('');
    const [bookingContext, setBookingContext] = useState<PatientBookingContext | null>(null);

    useEffect(() => {
        if (!token) return;
        request<{ data: { cityMunicipality?: string | null } }>('/profile/mine', { token })
            .then((result) => setPatientCity(result.data.cityMunicipality?.trim() ?? ''))
            .catch(() => setPatientCity(''));
    }, [token]);

    if (!current) return null;
    const bookFacility = (facility: NetworkFacility) =>
        setBookingContext({ facilityId: String(facility.id), doctorId: '', source: 'facility' });

    return (
        <PatientDashboardLayout>
            <section
                className="rounded-[1.5rem] border border-teal-950/10 bg-[radial-gradient(circle_at_top_right,#b9f3e6,transparent_32%),linear-gradient(135deg,#f4fffc,#e1f5f0)] px-6 py-9 shadow-sm sm:px-8"
                aria-labelledby="patient-network-heading"
            >
                <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Care network</p>
                <h1
                    id="patient-network-heading"
                    className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl"
                >
                    Our network
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                    Browse active facilities, compare available specialties, and start a booking with the facility you
                    choose.
                    {patientCity ? ` Facilities in ${patientCity} appear first.` : ''}
                </p>
            </section>
            <section className="mt-7" aria-label="Active facilities">
                <NetworkFacilityCards
                    patientCity={patientCity}
                    onBook={bookFacility}
                    onViewFacility={(facility) => navigate(`/patient/our-network/facility/${facility.id}`)}
                />
            </section>
            {bookingContext && (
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
