import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { session } from '../../api';
import PatientBookingModal, { type PatientBookingContext } from './PatientBookingModal';
import ReferralWorkspace from '../../shared/components/ReferralWorkspace';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';

/** Lets patients review their referrals and approve handoff. @example <PatientReferrals /> */
export default function PatientReferrals() {
    const [booking, setBooking] = useState<PatientBookingContext | null>(null);
    const navigate = useNavigate();
    const token = session()?.token;
    return (
        <PatientDashboardLayout>
            <ReferralWorkspace patient onBook={(context) => setBooking({ ...context, source: 'doctor' })} />
            {booking && token && (
                <PatientBookingModal
                    token={token}
                    context={booking}
                    onClose={() => setBooking(null)}
                    onBooked={() => {
                        setBooking(null);
                        navigate('/patient/appointments');
                    }}
                />
            )}
        </PatientDashboardLayout>
    );
}
