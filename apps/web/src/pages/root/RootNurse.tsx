import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import { LoadingState, Notice, UserAvatar } from '../../shared/components';
import { VitalsRegister } from '../admin/Nurse';
type Details = {
    profile: { name: string; email: string; avatarUrl?: string; facilityNames: string };
    vitals: Parameters<typeof VitalsRegister>[0]['rows'];
};
/** Displays a root-visible nurse profile with facility coverage and vitals register. */
export default function RootNurse() {
    const { nurseId } = useParams();
    const [data, setData] = useState<Details | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!nurseId || !session()?.token) return;
        request<{ data: Details }>(`/root/nurses/${nurseId}`, { token: session()!.token })
            .then((r) => setData(r.data))
            .catch((e: Error) => setError(e.message));
    }, [nurseId]);
    if (error) return <Notice tone="danger">{error}</Notice>;
    if (!data) return <LoadingState label="Loading nurse" />;
    return (
        <section>
            <Link to="/root/nurses" className="text-sm font-bold text-teal-800 hover:underline">
                ← Nurses
            </Link>
            <header className="portal-page-header mt-4 grid gap-5 p-6 sm:grid-cols-[auto_1fr] sm:p-8">
                <UserAvatar
                    name={data.profile.name}
                    avatarUrl={data.profile.avatarUrl}
                    token={session()?.token}
                    size="md"
                />
                <div>
                    <p className="font-mono text-xs uppercase tracking-[.16em] text-teal-700">Network nursing record</p>
                    <h1 className="mt-1 text-3xl font-extrabold">{data.profile.name}</h1>
                    <p className="mt-2 font-semibold text-teal-800">
                        {data.profile.facilityNames || 'No active facility assignment'}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{data.profile.email}</p>
                </div>
            </header>
            <VitalsRegister rows={data.vitals} />
        </section>
    );
}
