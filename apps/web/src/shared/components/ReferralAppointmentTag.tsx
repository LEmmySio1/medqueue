import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadReferrals, session } from '../../api';

/** Shows an authorized referral tag on the visit. @example <ReferralAppointmentTag appointmentId="1" facilityId="2" /> */
export default function ReferralAppointmentTag({
    appointmentId,
    facilityId = '',
}: {
    appointmentId: string;
    facilityId?: string;
}) {
    const [record, setRecord] = useState({ key: '', status: '' });
    const key = facilityId + ':' + appointmentId;
    const current = session();
    const token = current?.token;
    const doctor = current?.role === 'doctor';
    const patient = current?.role === 'patient';
    const [refresh, setRefresh] = useState(0);
    useRealtimeInvalidation(() => setRefresh((n) => n + 1));
    useEffect(() => {
        if (!token || (!doctor && !patient) || (doctor && !facilityId) || !appointmentId) return;
        const c = new AbortController();
        loadReferrals(token, patient ? undefined : facilityId, c.signal, appointmentId)
            .then(({ data }) => {
                if (!c.signal.aborted)
                    setRecord({
                        key,
                        status: data[0]?.status ?? '',
                    });
            })
            .catch(() => {});
        return () => c.abort();
    }, [token, doctor, patient, facilityId, appointmentId, key, refresh]);
    return record.key === key && record.status ? (
        <Link
            to={patient ? '/patient/referrals' : '/referrals'}
            className="mt-2 inline-block rounded bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800"
        >
            Referral · {record.status}
        </Link>
    ) : null;
}
