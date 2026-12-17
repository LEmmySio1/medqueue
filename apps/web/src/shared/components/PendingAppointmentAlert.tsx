import { useEffect, useState } from 'react';
import { IconAlertTriangle } from '@tabler/icons-react';
import { request, session } from '../../api';
import { Alert } from './Alert';

/** Shows administrators an urgent alert when an aging pending appointment needs review. @example <PendingAppointmentAlert /> */
export function PendingAppointmentAlert() {
    const current = session();
    const [count, setCount] = useState(0);

    useEffect(() => {
        if (current?.role !== 'admin') return;

        let active = true;
        const load = async () => {
            const facilityId = sessionStorage.getItem('medqueue_active_facility');
            if (!facilityId) {
                if (active) setCount(0);
                return;
            }
            try {
                const response = await request<{ data: { count: number } }>(
                    `/admin/appointments/pending-alert?facilityId=${encodeURIComponent(facilityId)}`,
                    { token: current.token },
                );
                if (active) setCount(response.data.count);
            } catch {
                if (active) setCount(0);
            }
        };

        void load();
        const refresh = () => void load();
        window.addEventListener('medqueue-facility-change', refresh);
        return () => {
            active = false;
            window.removeEventListener('medqueue-facility-change', refresh);
        };
    }, [current?.role, current?.token]);

    if (count < 1) return null;

    return (
        <div className="portal-pending-appointment-alert mb-6 w-full">
            <Alert
                variant="warning"
                title="Urgent: pending appointments need review"
                icon={<IconAlertTriangle className="size-5" />}
            >
                {count} pending {count === 1 ? 'appointment has' : 'appointments have'} been waiting at least one day
                and {count === 1 ? 'is' : 'are'} scheduled three or more days from today. Review and confirm or update
                {count === 1 ? ' it' : ' them'} now.
            </Alert>
        </div>
    );
}
