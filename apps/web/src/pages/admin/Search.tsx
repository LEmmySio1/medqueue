import { useEffect, useRef, useState } from 'react';
import { request, session } from '../../api';
import Modal from '../../shared/components/Modal';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import {
    LoadingState,
    Notice,
    RecordDetailGrid,
    RecordDetailSection,
    StatusChip,
    UserAvatar,
} from '../../shared/components';
import {
    categoryDetails,
    mapOperationalResults,
    operationalSearchEndpoint,
    type OperationalSearchResult,
} from '../../utils/operationalSearch';

/**
 * Stores categories By Role for the current UI state or rendering flow.
 * @type {{ readonly admin: readonly [readonly ["patient", "Patients"], readonly ["appointment", "Appointments"], readonly ["doctor", "Doctors"]]; readonly doctor: readonly [readonly ["patient", "Patients"], readonly ["appointment", "Appointments"]]; }}
 * @example
 * const categoriesByRole = value;
 */

const categoriesByRole = {
    admin: [
        ['patient', 'Patients'],
        ['appointment', 'Appointments'],
        ['doctor', 'Doctors'],
        ['specialization', 'Specializations'],
    ],
    doctor: [
        ['patient', 'Patients'],
        ['appointment', 'Appointments'],
    ],
} as const;

/**
 * Defines the category type.
 * @example
 * const value: Category = undefined as Category;
 */

type Category = (typeof categoriesByRole.admin)[number][0];

/** Searches the active facility's role-authorized patients, appointments, and clinicians. @example <Search /> */
export default function Search() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();

    /**
     * Stores categories for the current UI state or rendering flow.
     * @type {readonly [readonly ["patient", "Patients"], readonly ["appointment", "Appointments"], readonly ["doctor", "Doctors"]] | readonly [readonly ["patient", "Patients"], readonly ["appointment", "Appointments"]]}
     * @example
     * const categories = value;
     */

    const categories = categoriesByRole[current?.role as keyof typeof categoriesByRole] ?? categoriesByRole.admin;

    /**
     * Stores [facility Id, set Facility Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [facilityId, setFacilityId] = value;
     */

    const [facilityId, setFacilityId] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');

    /**
     * Stores [category, set Category] for the current UI state or rendering flow.
     * @type {["doctor" | "patient" | "appointment", import("react").Dispatch<import("react").SetStateAction<"doctor" | "patient" | "appointment">>]}
     * @example
     * const [category, setCategory] = value;
     */

    const [category, setCategory] = useState<Category>(() => categories[0]?.[0] ?? 'patient');

    /**
     * Stores [query, set Query] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [query, setQuery] = value;
     */

    const [query, setQuery] = useState('');
    const [specializationSuggestions, setSpecializationSuggestions] = useState<string[]>([]);
    const [suggestionsOpen, setSuggestionsOpen] = useState(false);
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

    /**
     * Stores [results, set Results] for the current UI state or rendering flow.
     * @type {[OperationalSearchResult[], import("react").Dispatch<import("react").SetStateAction<OperationalSearchResult[]>>]}
     * @example
     * const [results, setResults] = value;
     */

    const [results, setResults] = useState<OperationalSearchResult[]>([]);

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[OperationalSearchResult | null, import("react").Dispatch<import("react").SetStateAction<OperationalSearchResult | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<OperationalSearchResult | null>(null);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(false);

    /**
     * Stores [error, set Error] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState('');

    /**
     * Stores [searched, set Searched] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [searched, setSearched] = value;
     */

    const [searched, setSearched] = useState(false);

    /**
     * Stores controller for the current UI state or rendering flow.
     * @type {import("react").RefObject<AbortController | null>}
     * @example
     * const controller = value;
     */

    const controller = useRef<AbortController | null>(null);

    /**
     * Stores label for the current UI state or rendering flow.
     * @type {"Appointments" | "Patients" | "Doctors"}
     * @example
     * const label = value;
     */

    const label = categories.find(([value]) => value === category)![1];

    /**
     * Stores appointment Search for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const appointmentSearch = value;
     */

    const appointmentSearch = category === 'appointment';

    /**
     * Stores people Search for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const peopleSearch = value;
     */

    const peopleSearch = category === 'patient' || category === 'doctor' || category === 'specialization';

    useEffect(() => {
        /**
         * Performs the sync Facility operation.
         * @returns () => void, the result of the operation.
         * @example
         * syncFacility()
         */

        const syncFacility = () => {
            controller.current?.abort();
            setFacilityId(sessionStorage.getItem('medqueue_active_facility') ?? '');
            setResults([]);
            setSelected(null);
            setSearched(false);
            setError('');
            setLoading(false);
        };
        window.addEventListener('medqueue-facility-change', syncFacility);
        return () => {
            window.removeEventListener('medqueue-facility-change', syncFacility);
            controller.current?.abort();
        };
    }, []);

    useEffect(() => {
        if (category !== 'specialization' || !facilityId || !current?.token) {
            return;
        }
        const suggestionController = new AbortController();
        request<{ data: Array<{ name: string }> }>(
            `/admin/specializations?${new URLSearchParams({ facilityId, q: query })}`,
            { token: current.token, signal: suggestionController.signal },
        )
            .then(({ data }) => setSpecializationSuggestions(data.map((item) => item.name)))
            .catch(() => setSpecializationSuggestions([]));
        return () => suggestionController.abort();
    }, [category, current?.token, facilityId, query]);

    if (!current) return null;

    /**
     * Performs the load operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * load()
     */

    const load = async (searchText = query) => {
        /**
         * Stores term for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const term = value;
         */

        const term = searchText.trim();
        if (term.length < 3 || loading || !facilityId) return;
        controller.current?.abort();

        /**
         * Stores next for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const next = value;
         */

        const next = new AbortController();
        controller.current = next;
        setLoading(true);
        setError('');
        setSearched(false);
        try {
            /**
             * Stores response for the current UI state or rendering flow.
             * @type {{ data: Array<Record<string, unknown>>; }}
             * @example
             * const response = value;
             */

            const response = await request<{
                /**
                 * Represents data.
                 * @type {Record<string, unknown>[]}
                 * @example
                 * data: undefined
                 */
                data: Array<Record<string, unknown>>;
            }>(operationalSearchEndpoint(category, term, facilityId), { token: current.token, signal: next.signal });
            if (!next.signal.aborted)
                setResults(
                    mapOperationalResults(
                        response.data,
                        category === 'specialization' ? 'doctor' : category,
                        current.role,
                    ),
                );
            if (!next.signal.aborted) setSearched(true);
        } catch (cause) {
            if (!next.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to search.');
        } finally {
            if (controller.current === next) setLoading(false);
        }
    };

    const selectSpecialization = (suggestion: string) => {
        setQuery(suggestion);
        setSuggestionsOpen(false);
        setActiveSuggestionIndex(-1);
        void load(suggestion);
    };

    return (
        <>
            <section className="portal-page-header portal-page-header--persistent">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Facility Operations</p>
                    <h1 className="mt-1 text-3xl font-extrabold text-ink">Search</h1>
                    <p className="mt-2 max-w-2xl text-pretty text-sm text-slate-600">
                        Search the selected facility’s authorized patient, appointment, and clinician records.
                    </p>
                </div>
            </section>
            {!facilityId && (
                <div className="mt-4">
                    <Notice tone="warning">Choose a current facility before searching these records.</Notice>
                </div>
            )}
            <div className="mb-6 flex min-h-14 flex-wrap items-stretch rounded border border-slate-300 bg-white shadow-sm focus-within:border-clinical focus-within:shadow-md sm:flex-nowrap">
                <div className="relative flex min-w-0 flex-1 items-center">
                    <input
                        type="search"
                        autoComplete="off"
                        aria-label={`Search ${label.toLowerCase()}`}
                        aria-autocomplete={category === 'specialization' ? 'list' : undefined}
                        aria-expanded={category === 'specialization' ? suggestionsOpen : undefined}
                        aria-controls={
                            category === 'specialization' ? 'facility-specialization-suggestions' : undefined
                        }
                        aria-activedescendant={
                            category === 'specialization' &&
                            activeSuggestionIndex >= 0 &&
                            activeSuggestionIndex < specializationSuggestions.length
                                ? `facility-specialization-suggestion-${activeSuggestionIndex}`
                                : undefined
                        }
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setResults([]);
                            setSearched(false);
                            setError('');
                            setSuggestionsOpen(category === 'specialization');
                            setActiveSuggestionIndex(-1);
                            setSpecializationSuggestions([]);
                        }}
                        onFocus={() => {
                            setSuggestionsOpen(category === 'specialization');
                            setActiveSuggestionIndex(-1);
                        }}
                        onBlur={() =>
                            window.setTimeout(() => {
                                setSuggestionsOpen(false);
                                setActiveSuggestionIndex(-1);
                            }, 150)
                        }
                        onKeyDown={(event) => {
                            if (category === 'specialization' && specializationSuggestions.length > 0) {
                                if (event.key === 'ArrowDown') {
                                    event.preventDefault();
                                    setSuggestionsOpen(true);
                                    setActiveSuggestionIndex((index) =>
                                        Math.min(index + 1, specializationSuggestions.length - 1),
                                    );
                                    return;
                                }
                                if (event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    setSuggestionsOpen(true);
                                    setActiveSuggestionIndex((index) =>
                                        index <= 0 ? specializationSuggestions.length - 1 : index - 1,
                                    );
                                    return;
                                }
                                if (event.key === 'Enter' && activeSuggestionIndex >= 0) {
                                    event.preventDefault();
                                    selectSpecialization(specializationSuggestions[activeSuggestionIndex]!);
                                    return;
                                }
                            }
                            if (category === 'specialization' && event.key === 'Escape') {
                                setSuggestionsOpen(false);
                                setActiveSuggestionIndex(-1);
                                return;
                            }
                            if (event.key === 'Enter') void load();
                        }}
                        placeholder={`Search ${label.toLowerCase()}`}
                        className="h-full min-h-12 w-full border-0 bg-transparent px-4 text-sm outline-none focus:border-0 focus:ring-0"
                    />
                    {category === 'specialization' && suggestionsOpen && specializationSuggestions.length > 0 && (
                        <ul
                            id="facility-specialization-suggestions"
                            className="absolute left-0 right-0 top-full z-20 max-h-64 overflow-auto rounded-b-lg border border-slate-200 bg-white py-1 shadow-lg"
                            role="listbox"
                            aria-label="Facility specialization suggestions"
                        >
                            {specializationSuggestions.map((suggestion, index) => (
                                <li key={suggestion} role="presentation">
                                    <button
                                        id={`facility-specialization-suggestion-${index}`}
                                        type="button"
                                        role="option"
                                        aria-selected={activeSuggestionIndex === index}
                                        tabIndex={-1}
                                        className={`w-full px-4 py-2 text-left text-sm font-medium text-slate-800 hover:bg-teal-50 focus-visible:bg-teal-50 focus-visible:outline-none ${
                                            activeSuggestionIndex === index ? 'bg-teal-50' : ''
                                        }`}
                                        onMouseDown={() => selectSpecialization(suggestion)}
                                    >
                                        {suggestion}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="w-full border-t border-slate-200 sm:w-52 sm:border-l sm:border-t-0">
                    <SearchableDropdown
                        variant="integrated"
                        ariaLabel="Search Category"
                        value={category}
                        onChange={(value) => {
                            controller.current?.abort();
                            setCategory(value as Category);
                            setResults([]);
                            setSelected(null);
                            setSearched(false);
                            setError('');
                            setSuggestionsOpen(false);
                            setActiveSuggestionIndex(-1);
                        }}
                        placeholder="Search Category"
                        searchPlaceholder="Search Categories"
                        options={categories.map(([value, categoryLabel]) => ({
                            value,
                            label: categoryLabel,
                            description:
                                value === 'appointment'
                                    ? 'Search appointments at the current facility'
                                    : value === 'specialization'
                                      ? 'Find doctors by specialization at the current facility'
                                      : `Search current-facility ${categoryLabel.toLowerCase()}`,
                        }))}
                    />
                </div>
                <button
                    type="button"
                    onClick={() => void load()}
                    disabled={query.trim().length < 3 || loading || !facilityId}
                    className="m-1 min-h-10 rounded bg-clinical px-5 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline-white disabled:bg-slate-400"
                >
                    Search
                </button>
            </div>
            {error && (
                <div className="mt-4">
                    <Notice tone="danger">{error}</Notice>
                </div>
            )}
            {loading && (
                <div className="mt-6">
                    <LoadingState label="Loading Search Results" />
                </div>
            )}
            {!loading && !error && results.length > 0 && (
                <section className="mt-6">
                    <div className="flex items-end justify-between gap-4">
                        <div>
                            <p className="text-xs font-bold uppercase text-teal-700">Search Results</p>
                            <h2 className="mt-1 text-xl font-extrabold text-ink">{label}</h2>
                        </div>
                        <span className="tabular-nums text-sm text-slate-500">{results.length} found</span>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {results.map((result, index) => (
                            <article
                                key={`${result.id}-${index}`}
                                className="flex min-h-40 flex-col rounded border border-slate-200 bg-white p-4 shadow-sm"
                            >
                                <div className="flex items-start gap-3">
                                    {peopleSearch && (
                                        <UserAvatar
                                            avatarUrl={result.avatarUrl}
                                            name={result.title}
                                            size="md"
                                            token={current.token}
                                        />
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold uppercase text-teal-700">{label}</p>
                                        <button
                                            type="button"
                                            onClick={() => setSelected(result)}
                                            className="mt-1 block rounded bg-transparent text-left text-lg font-extrabold text-clinical hover:text-teal-900 focus-visible:outline-teal-700"
                                        >
                                            {result.title}
                                        </button>
                                    </div>
                                </div>
                                <p className="mt-4 line-clamp-2 text-pretty text-sm text-slate-600">{result.detail}</p>
                                {appointmentSearch && (
                                    <div className="mt-auto pt-4">
                                        <StatusChip tone="info">Appointment</StatusChip>
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                </section>
            )}
            {!loading && !error && searched && results.length === 0 && (
                <p role="status" className="mt-6 rounded border border-slate-200 bg-white p-5 text-sm text-slate-600">
                    No {label.toLowerCase()} found. Try another search.
                </p>
            )}
            {selected && (
                <Modal title={selected.title} size="large" onClose={() => setSelected(null)}>
                    <div className="mb-5 rounded border border-teal-100 bg-mint/60 p-4">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-700">
                            Facility directory record
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                            Review the available {label.toLowerCase()} details for the currently selected facility.
                        </p>
                    </div>
                    <RecordDetailSection
                        eyebrow={appointmentSearch ? categoryDetails.appointment.label : label}
                        title="Record Details"
                    >
                        <RecordDetailGrid
                            items={[
                                { label: 'Directory', value: `${label} · Current Facility` },
                                { label: 'Record ID', value: String(selected.id), emphasis: 'code' },
                                ...selected.facts,
                            ]}
                        />
                    </RecordDetailSection>
                </Modal>
            )}
        </>
    );
}
