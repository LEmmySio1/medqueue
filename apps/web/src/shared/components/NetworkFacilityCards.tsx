import {
    IconArrowUpRight,
    IconBuildingHospital,
    IconCalendarPlus,
    IconCurrentLocation,
    IconMapPin,
    IconSearch,
    IconStethoscope,
} from '@tabler/icons-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { request } from '../../api';
import { LoadingState, Notice } from '.';
import { useDebouncedValue } from '../hooks/useDebouncedValue.ts';
import SearchableDropdown from './SearchableDropdown.tsx';

export type NetworkFacility = {
    id: number;
    name: string;
    facilityType: string;
    address: string | null;
    cityMunicipality: string | null;
    province: string | null;
    doctorCount: number;
    specializations: string[];
};

type NetworkFacilityPage = {
    items: NetworkFacility[];
    page: number;
    hasMore: boolean;
};

type NetworkFilters = {
    types: Array<{ name: string }>;
    specialties: Array<{ name: string }>;
    cities: Array<{ cityMunicipality: string; province: string }>;
};

const locationFor = (facility: NetworkFacility) =>
    [facility.address, facility.cityMunicipality, facility.province].filter(Boolean).join(', ') ||
    'Location available on request';

/** Displays the privacy-safe, active facility network with an optional booking handoff. */
export default function NetworkFacilityCards({
    patientCity,
    onBook,
    onViewFacility,
}: {
    patientCity?: string;
    onBook?: (facility: NetworkFacility) => void;
    onViewFacility?: (facility: NetworkFacility) => void;
}) {
    const [searchParams, setSearchParams] = useSearchParams();
    const [facilities, setFacilities] = useState<NetworkFacility[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
    const [filters, setFilters] = useState<NetworkFilters>({ types: [], specialties: [], cities: [] });
    const [showFilters, setShowFilters] = useState(false);
    const [facilityType, setFacilityType] = useState('');
    const [city, setCity] = useState('');
    const [selectedSpecializations, setSelectedSpecializations] = useState<string[]>([]);
    const [nearbyNotice, setNearbyNotice] = useState('');
    const loadMoreRef = useRef<HTMLDivElement>(null);
    const pageRef = useRef(0);
    const loadingRef = useRef(false);
    const requestControllerRef = useRef<AbortController | null>(null);
    const debouncedSearch = useDebouncedValue(search);

    useEffect(() => {
        const keyword = debouncedSearch.trim();
        if ((searchParams.get('search') ?? '') === keyword) return;

        const nextSearchParams = new URLSearchParams(searchParams);
        if (keyword) nextSearchParams.set('search', keyword);
        else nextSearchParams.delete('search');
        setSearchParams(nextSearchParams, { replace: true });
    }, [debouncedSearch, searchParams, setSearchParams]);

    useEffect(() => {
        request<{ data: NetworkFilters }>('/public/network/filters')
            .then((result) => setFilters(result.data))
            .catch(() => setFilters({ types: [], specialties: [], cities: [] }));
    }, []);

    const loadPage = useCallback(
        async (page: number, replace = false) => {
            if (loadingRef.current && !replace) return;
            if (replace) requestControllerRef.current?.abort();
            const controller = new AbortController();
            requestControllerRef.current = controller;
            loadingRef.current = true;
            if (replace) setLoading(true);
            else setLoadingMore(true);
            try {
                const query = new URLSearchParams({ page: String(page), pageSize: '24' });
                if (patientCity?.trim()) query.set('prioritizeCity', patientCity.trim());
                if (debouncedSearch.trim()) query.set('search', debouncedSearch.trim());
                if (facilityType) query.set('type', facilityType);
                if (city) query.set('city', city);
                if (selectedSpecializations.length) query.set('specializations', selectedSpecializations.join('|'));
                const result = await request<{ data: NetworkFacilityPage }>(`/public/network?${query}`, {
                    signal: controller.signal,
                });
                setFacilities((current) => (replace ? result.data.items : [...current, ...result.data.items]));
                pageRef.current = result.data.page;
                setHasMore(result.data.hasMore);
                setError('');
            } catch (cause) {
                if (cause instanceof Error && cause.name === 'AbortError') return;
                setError(cause instanceof Error ? cause.message : 'Unable to load the care network.');
            } finally {
                if (requestControllerRef.current === controller) {
                    loadingRef.current = false;
                    setLoading(false);
                    setLoadingMore(false);
                }
            }
        },
        [city, debouncedSearch, facilityType, patientCity, selectedSpecializations],
    );

    useEffect(() => {
        void loadPage(1, true);
        return () => requestControllerRef.current?.abort();
    }, [loadPage]);

    useEffect(() => {
        const target = loadMoreRef.current;
        if (!target || !hasMore) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) void loadPage(pageRef.current + 1);
            },
            { rootMargin: '320px' },
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [hasMore, loadPage]);

    const hasLocalFacilities = Boolean(
        patientCity?.trim() &&
        facilities.some(
            (facility) => facility.cityMunicipality?.trim().toLowerCase() === patientCity.trim().toLowerCase(),
        ),
    );

    const clearFilters = () => {
        setFacilityType('');
        setCity('');
        setSelectedSpecializations([]);
        setNearbyNotice('');
    };

    const filterCount = Number(Boolean(facilityType)) + Number(Boolean(city)) + selectedSpecializations.length;

    return (
        <div className="grid gap-5">
            <form
                role="search"
                onSubmit={(event) => event.preventDefault()}
                className="rounded-2xl border border-teal-950/10 bg-white p-5 shadow-sm"
            >
                <label htmlFor="network-facility-search" className="block text-sm font-bold text-slate-900">
                    Find care in our network
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                        <IconSearch
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-teal-700"
                        />
                        <input
                            id="network-facility-search"
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Facility name, address, or specialization"
                            aria-describedby="network-facility-search-help"
                            className="min-h-11 w-full rounded-xl border-slate-300 pl-10"
                        />
                    </div>
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-teal-700 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                            Clear search
                        </button>
                    )}
                </div>
                <div className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <p id="network-facility-search-help" className="text-sm text-slate-600">
                        Search active facilities by name, address, city or province, or available specialization.
                    </p>
                    <div className="flex shrink-0 items-center gap-4">
                        {filterCount > 0 && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-sm font-bold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                Clear filters
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowFilters((current) => !current)}
                            aria-expanded={showFilters}
                            className="text-sm font-bold text-teal-800 underline decoration-teal-300 decoration-2 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                            Advanced filters{filterCount ? ` (${filterCount})` : ''}
                        </button>
                    </div>
                </div>
                <div>
                    {showFilters && (
                        <div className="mt-4 grid gap-3 rounded-xl bg-teal-50/60 p-3 sm:grid-cols-2 xl:grid-cols-[minmax(10.5rem,.8fr)_repeat(3,minmax(0,1fr))] xl:items-start">
                            {onBook && patientCity?.trim() && (
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const match = filters.cities.find(
                                                (item) =>
                                                    item.cityMunicipality.toLowerCase() ===
                                                    patientCity.trim().toLowerCase(),
                                            );
                                            setCity(match ? `${match.cityMunicipality}|${match.province}` : '');
                                            setNearbyNotice(
                                                match
                                                    ? `Showing facilities in ${match.cityMunicipality}, ${match.province}.`
                                                    : 'Your saved city is not currently in the network directory.',
                                            );
                                        }}
                                        className="mt-1.5 flex h-11 min-h-0 w-full items-center justify-center gap-2 rounded-xl border border-teal-700 bg-teal-700 px-3 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                    >
                                        <IconCurrentLocation aria-hidden="true" className="size-4" /> Near Me
                                    </button>
                                    {nearbyNotice && <p className="mt-2 text-xs text-slate-600">{nearbyNotice}</p>}
                                </div>
                            )}
                            <div>
                                <SearchableDropdown
                                    options={filters.types.map((item) => ({
                                        value: item.name,
                                        label: item.name,
                                        selectedDescription: '',
                                    }))}
                                    value={facilityType}
                                    onChange={setFacilityType}
                                    placeholder="All facility types"
                                    searchPlaceholder="Search facility types"
                                    ariaLabel="Facility type"
                                    triggerClassName="h-11 min-h-0 overflow-hidden"
                                />
                            </div>
                            <div>
                                <SearchableDropdown
                                    options={filters.cities.map((item) => ({
                                        value: `${item.cityMunicipality}|${item.province}`,
                                        label: item.cityMunicipality,
                                        description: item.province,
                                        searchText: `${item.cityMunicipality} ${item.province}`,
                                        selectedDescription: '',
                                    }))}
                                    value={city}
                                    onChange={setCity}
                                    placeholder="All cities and municipalities"
                                    searchPlaceholder="Search city or province"
                                    ariaLabel="City or municipality"
                                    triggerClassName="h-11 min-h-0 overflow-hidden"
                                />
                            </div>
                            <div>
                                <SearchableDropdown
                                    options={filters.specialties.map((item) => ({
                                        value: item.name,
                                        label: item.name,
                                        selectedDescription: '',
                                    }))}
                                    value=""
                                    onChange={() => undefined}
                                    selectedValues={selectedSpecializations}
                                    onToggle={(value) =>
                                        setSelectedSpecializations((current) =>
                                            current.includes(value)
                                                ? current.filter((item) => item !== value)
                                                : [...current, value],
                                        )
                                    }
                                    placeholder="All specializations"
                                    searchPlaceholder="Search specializations"
                                    ariaLabel="Filter by specializations"
                                    triggerClassName="h-11 min-h-0 overflow-hidden"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </form>
            {loading ? (
                <LoadingState label="Loading the care network" />
            ) : error ? (
                <Notice tone="danger">{error}</Notice>
            ) : !facilities.length ? (
                <Notice tone="info">
                    {search.trim() || filterCount
                        ? 'No active facilities match that search.'
                        : 'There are no active facilities in the network at this time.'}
                </Notice>
            ) : (
                <div className="columns-1 gap-5 sm:columns-2 xl:columns-3" aria-busy={loadingMore}>
                    {facilities.map((facility, index) => {
                        const isLocal = Boolean(
                            patientCity?.trim() &&
                            facility.cityMunicipality?.trim().toLowerCase() === patientCity.trim().toLowerCase(),
                        );
                        return (
                            <article
                                key={facility.id}
                                className="group relative mb-5 break-inside-avoid overflow-hidden rounded-2xl border border-teal-950/10 bg-white shadow-[0_10px_28px_rgba(15,118,110,.08)] transition duration-200 hover:-translate-y-1 hover:border-teal-700/25 hover:shadow-[0_18px_38px_rgba(15,118,110,.14)] motion-reduce:transition-none"
                            >
                                <div className="h-1.5 bg-gradient-to-r from-teal-700 via-emerald-500 to-cyan-400" />
                                <div className="p-6">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-100">
                                                <IconBuildingHospital aria-hidden="true" className="size-5" />
                                            </span>
                                            <p className="text-xs font-bold uppercase tracking-[.14em] text-teal-700">
                                                {facility.facilityType}
                                            </p>
                                        </div>
                                        {isLocal && (
                                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[.12em] text-emerald-800">
                                                Near you
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="mt-4 text-xl font-extrabold tracking-tight text-slate-950">
                                        {onViewFacility ? (
                                            <button
                                                type="button"
                                                onClick={() => onViewFacility(facility)}
                                                className="inline-flex items-start gap-2 rounded text-left transition hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
                                            >
                                                <span className="underline decoration-teal-200 decoration-2 underline-offset-4 group-hover:decoration-teal-500">
                                                    {facility.name}
                                                </span>
                                                <IconArrowUpRight
                                                    aria-hidden="true"
                                                    className="mt-1 size-4 shrink-0 text-teal-700"
                                                />
                                            </button>
                                        ) : (
                                            facility.name
                                        )}
                                    </h2>
                                    <p className="mt-4 flex gap-2 text-sm leading-6 text-slate-600">
                                        <IconMapPin
                                            aria-hidden="true"
                                            className="mt-0.5 size-4 shrink-0 text-teal-700"
                                        />
                                        {locationFor(facility)}
                                    </p>
                                    <p className="mt-5 flex items-center gap-2 border-y border-slate-100 py-3 text-sm font-bold text-slate-800">
                                        <IconStethoscope aria-hidden="true" className="size-4 text-teal-700" />
                                        {facility.doctorCount} {facility.doctorCount === 1 ? 'doctor' : 'doctors'}
                                    </p>
                                    <div
                                        className="mt-4 flex flex-wrap gap-1.5"
                                        aria-label={`Specializations at ${facility.name}`}
                                    >
                                        {facility.specializations.length ? (
                                            facility.specializations.map((specialization) => (
                                                <span
                                                    key={specialization}
                                                    className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700"
                                                >
                                                    {specialization}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="text-sm text-slate-500">
                                                Specializations are being updated.
                                            </span>
                                        )}
                                    </div>
                                    {onBook && (
                                        <button
                                            type="button"
                                            onClick={() => onBook(facility)}
                                            className="mt-6 inline-flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-2.5 text-left text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:from-teal-800 hover:to-teal-700 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 motion-reduce:transform-none"
                                        >
                                            <span className="inline-flex items-center gap-2">
                                                <IconCalendarPlus aria-hidden="true" className="size-5" /> Book now
                                            </span>
                                            <span aria-hidden="true">→</span>
                                        </button>
                                    )}
                                    {hasLocalFacilities && index === 0 && patientCity && (
                                        <span className="sr-only">Facilities in {patientCity} are listed first.</span>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                    {hasMore && (
                        <div
                            ref={loadMoreRef}
                            className="break-inside-avoid py-5 text-center"
                            role="status"
                            aria-live="polite"
                        >
                            {loadingMore ? 'Loading more facilities…' : 'Scroll to load more facilities.'}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
