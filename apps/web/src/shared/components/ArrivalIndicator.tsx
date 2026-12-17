import { intakeProgress } from '../../utils/careProgress';
import { useState } from 'react';
import { markAppointmentArrived, session } from '../../api';
import { actionButtonClass } from './actionButtonClass';

/** Reception state is independent of booking confirmation and consultation status. */
export default function ArrivalIndicator({
    appointmentId,
    facilityId,
    arrivedAt,
    hasVitals,
    status,
    onRecorded,
}: {
    appointmentId: number;
    facilityId: string;
    arrivedAt?: string | null;
    hasVitals: boolean;
    status: string;
    onRecorded: () => void;
}) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const current = session();
    const canRecord = ['admin', 'nurse', 'staff'].includes(current?.role ?? '');
    if (status === 'pending' && canRecord)
        return <p className="text-sm text-slate-600">Awaiting confirmation before check-in.</p>;
    if (status !== 'confirmed') return null;
    return (
        <div className="space-y-2 text-sm">
            <p className="font-semibold text-slate-700">
                {intakeProgress({ status, arrivedAt, hasRecordedVitals: hasVitals })}
                {arrivedAt && canRecord && <span className="block font-normal">Checked in</span>}
            </p>

            {!arrivedAt && canRecord && (
                <button
                    type="button"
                    disabled={saving}
                    className={actionButtonClass('secondary')}
                    onClick={async () => {
                        if (saving || !current || !facilityId) return;
                        setSaving(true);
                        setError('');
                        try {
                            await markAppointmentArrived(current.token, Number(facilityId), appointmentId);
                            if (sessionStorage.getItem('medqueue_active_facility') === facilityId) onRecorded();
                        } catch (reason) {
                            setError(reason instanceof Error ? reason.message : 'Could not record arrival. Try again.');
                        } finally {
                            setSaving(false);
                        }
                    }}
                >
                    {saving ? 'Recording…' : 'Mark arrived'}
                </button>
            )}
            {error && (
                <p role="alert" className="text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
