import { useState } from 'react';
import { TabbedPanel, TabbedUi } from '../../shared/components/TabbedUi.tsx';
import { PageActions } from '../../shared/components/PageActions.tsx';
import { RefreshListButton } from '../../shared/components/RefreshListButton.tsx';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue.ts';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import { FacilityList } from './FacilityDirectory.tsx';

type ProfessionalTab = 'doctors' | 'nurses';

/** Keeps the active facility's doctor and nurse directories in one accessible workspace. */
export default function AdminMedicalProfessionals() {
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
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Facility directory</p>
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
                id="admin-medical-professionals"
                label="Clinicians"
                value={tab}
                onChange={setTab}
                className="mb-6"
                items={[
                    { value: 'doctors', label: 'Doctors' },
                    { value: 'nurses', label: 'Nurses' },
                ]}
            />
            <TabbedPanel id="admin-medical-professionals" value="doctors" selectedValue={tab}>
                <FacilityList
                    key={`doctors-${debouncedSearch}-${refreshKey}`}
                    title="Doctors"
                    kind="doctors"
                    searchQuery={debouncedSearch}
                    onSearchQueryChange={setSearch}
                    hidePageHeader
                    onLoadingChange={setRefreshing}
                />
            </TabbedPanel>
            <TabbedPanel id="admin-medical-professionals" value="nurses" selectedValue={tab}>
                <FacilityList
                    key={`nurses-${debouncedSearch}-${refreshKey}`}
                    title="Nurses"
                    kind="nurses"
                    searchQuery={debouncedSearch}
                    onSearchQueryChange={setSearch}
                    hidePageHeader
                    onLoadingChange={setRefreshing}
                />
            </TabbedPanel>
        </main>
    );
}
