import { useState } from 'react';
import { TabbedPanel, TabbedUi } from '../../shared/components/TabbedUi.tsx';
import { PageActions } from '../../shared/components/PageActions.tsx';
import { RefreshListButton } from '../../shared/components/RefreshListButton.tsx';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue.ts';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import RootDoctors from './RootDoctors.tsx';
import RootNurses from './RootNurses.tsx';

type ProfessionalTab = 'doctors' | 'nurses' | 'inactive-doctors' | 'inactive-nurses';

/** Keeps the root clinical directory in one accessible tabbed workspace. */
export default function RootMedicalProfessionals() {
    const [tab, setTab] = useState<ProfessionalTab>('doctors');
    const [search, setSearch] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));
    const [refreshing, setRefreshing] = useState(false);
    const debouncedSearch = useDebouncedValue(search);
    return (
        <main className="w-full">
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Network directory</p>
                        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Clinicians</h1>
                    </div>
                </div>
            </section>
            <PageActions
                attached
                className="mb-6"
                search={
                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        className="min-h-10 w-full min-w-64 rounded border border-slate-200 bg-white px-3 text-sm sm:w-[22rem]"
                        placeholder="Search doctors and nurses"
                        aria-label="Search clinicians"
                    />
                }
            >
                <RefreshListButton onClick={() => setRefreshKey((value) => value + 1)} loading={refreshing} />
            </PageActions>
            <TabbedUi
                id="medical-professionals"
                label="Medical professionals"
                value={tab}
                onChange={setTab}
                className="mb-6"
                items={[
                    { value: 'doctors', label: 'Doctors' },
                    { value: 'nurses', label: 'Nurses' },
                    { value: 'inactive-doctors', label: 'Inactive Doctors' },
                    { value: 'inactive-nurses', label: 'Inactive Nurses' },
                ]}
            />
            <TabbedPanel id="medical-professionals" value="doctors" selectedValue={tab}>
                <RootDoctors
                    key={`doctors-${debouncedSearch}-${refreshKey}`}
                    queryOverride={debouncedSearch}
                    onLoadingChange={setRefreshing}
                />
            </TabbedPanel>
            <TabbedPanel id="medical-professionals" value="nurses" selectedValue={tab}>
                <RootNurses
                    key={`nurses-${debouncedSearch}-${refreshKey}`}
                    queryOverride={debouncedSearch}
                    onLoadingChange={setRefreshing}
                />
            </TabbedPanel>
            <TabbedPanel id="medical-professionals" value="inactive-doctors" selectedValue={tab}>
                <RootDoctors
                    key={`inactive-doctors-${debouncedSearch}-${refreshKey}`}
                    queryOverride={debouncedSearch}
                    onLoadingChange={setRefreshing}
                    active={false}
                />
            </TabbedPanel>
            <TabbedPanel id="medical-professionals" value="inactive-nurses" selectedValue={tab}>
                <RootNurses
                    key={`inactive-nurses-${debouncedSearch}-${refreshKey}`}
                    queryOverride={debouncedSearch}
                    onLoadingChange={setRefreshing}
                    active={false}
                />
            </TabbedPanel>
        </main>
    );
}
