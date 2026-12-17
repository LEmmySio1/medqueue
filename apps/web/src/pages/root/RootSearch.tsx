import { useEffect, useRef, useState } from 'react';
import { request, session } from '../../api';
import Modal from '../../shared/components/Modal';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import {
    humanizeRecordKey,
    EmailAddress,
    LoadingState,
    Notice,
    RecordDetailGrid,
    RecordDetailSection,
    UserAvatar,
} from '../../shared/components';

/**
 * Stores categories for the current UI state or rendering flow.
 * @type {readonly [readonly ["doctors", "Doctors"], readonly ["facilities", "Facilities"], readonly ["appointments", "Appointments"], readonly ["nurses", "Nurses"], readonly ["patients", "Patients"], readonly ["users", "Users"]]}
 * @example
 * const categories = value;
 */

const categories = [
    ['patients', 'Patients'],
    ['doctors', 'Doctors'],
    ['specializations', 'Specializations'],
    ['facilities', 'Facilities'],
    ['appointments', 'Appointments'],
    ['nurses', 'Nurses'],
    ['users', 'Users'],
] as const;

/**
 * Defines the kind type.
 * @example
 * const value: Kind = undefined as Kind;
 */

type Kind = (typeof categories)[number][0];

/**
 * Defines the row type.
 * @example
 * const value: Row = undefined as Row;
 */

type Row = Record<string, unknown>;

/**
 * Performs the title operation.
 * @param row - Row, used as input for row.
 * @returns (row: Row) => string, the result of the operation.
 * @example
 * title()
 */

const title = (row: Row) =>
    String(row.name ?? row.displayName ?? row.referenceCode ?? `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim());

/** Searches root-only, database-wide categories without a facility context. @example <RootSearch /> */
export default function RootSearch() {
    /**
     * Stores [kind, set Kind] for the current UI state or rendering flow.
     * @type {["appointments" | "doctors" | "facilities" | "nurses" | "patients" | "users", import("react").Dispatch<import("react").SetStateAction<"appointments" | "doctors" | "facilities" | "nurses" | "patients" | "users">>]}
     * @example
     * const [kind, setKind] = value;
     */

    const [kind, setKind] = useState<Kind>('patients');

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
     * @type {[Row[], import("react").Dispatch<import("react").SetStateAction<Row[]>>]}
     * @example
     * const [results, setResults] = value;
     */

    const [results, setResults] = useState<Row[]>([]);

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[Row | null, import("react").Dispatch<import("react").SetStateAction<Row | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<Row | null>(null);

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
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session}
     * @example
     * const current = value;
     */

    const current = session()!;

    useEffect(() => {
        if (kind !== 'specializations') {
            return;
        }
        const suggestionController = new AbortController();
        request<{ data: Array<{ name: string }> }>(`/public/specializations?q=${encodeURIComponent(query)}`, {
            token: current.token,
            signal: suggestionController.signal,
        })
            .then(({ data }) => setSpecializationSuggestions(data.map((item) => item.name)))
            .catch(() => setSpecializationSuggestions([]));
        return () => suggestionController.abort();
    }, [current.token, kind, query]);

    /**
     * Stores category Label for the current UI state or rendering flow.
     * @type {"Appointments" | "Facilities" | "Patients" | "Doctors" | "Nurses" | "Users"}
     * @example
     * const categoryLabel = value;
     */

    const categoryLabel = categories.find(([value]) => value === kind)![1];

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
        if (term.length < 3 || loading) return;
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
             * Stores value for the current UI state or rendering flow.
             * @type {{ data: { rows: Row[]; }; }}
             * @example
             * const value = value;
             */

            const value = await request<{
                /**
                 * Represents data.
                 * @type {{ rows: Row[]; }}
                 * @example
                 * data: undefined
                 */
                data: {
                    /**
                     * Represents rows.
                     * @type {Row[]}
                     * @example
                     * rows: undefined
                     */
                    rows: Row[];
                };
            }>(
                `/root/${kind === 'specializations' ? 'doctors' : kind}?${new URLSearchParams({
                    search: term,
                    page: '1',
                    pageSize: '50',
                    ...(kind === 'specializations' ? { specializationOnly: 'true' } : {}),
                })}`,
                {
                    token: current.token,
                    signal: next.signal,
                },
            );
            if (!next.signal.aborted) {
                setResults(value.data.rows);
                setSearched(true);
            }
        } catch (cause) {
            if (!next.signal.aborted)
                setError(cause instanceof Error ? cause.message : 'Unable to search the network.');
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
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Network Operations</p>
                    <h1 className="mt-1 text-3xl font-extrabold text-ink">Search The Network</h1>
                    <p className="mt-2 text-sm text-slate-600">
                        Search all authorized records without selecting a facility.
                    </p>
                </div>
            </section>
            <div className="mb-6 flex min-h-14 flex-wrap items-stretch rounded border border-slate-300 bg-white shadow-sm focus-within:border-clinical focus-within:shadow-md sm:flex-nowrap">
                <div className="relative flex min-w-0 flex-1 items-center">
                    <input
                        type="search"
                        autoComplete="off"
                        aria-label={`Search ${categoryLabel.toLowerCase()}`}
                        aria-autocomplete={kind === 'specializations' ? 'list' : undefined}
                        aria-expanded={kind === 'specializations' ? suggestionsOpen : undefined}
                        aria-controls={kind === 'specializations' ? 'root-specialization-suggestions' : undefined}
                        aria-activedescendant={
                            kind === 'specializations' &&
                            activeSuggestionIndex >= 0 &&
                            activeSuggestionIndex < specializationSuggestions.length
                                ? `root-specialization-suggestion-${activeSuggestionIndex}`
                                : undefined
                        }
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setResults([]);
                            setSearched(false);
                            setError('');
                            setSuggestionsOpen(kind === 'specializations');
                            setActiveSuggestionIndex(-1);
                            setSpecializationSuggestions([]);
                        }}
                        onFocus={() => {
                            setSuggestionsOpen(kind === 'specializations');
                            setActiveSuggestionIndex(-1);
                        }}
                        onBlur={() =>
                            window.setTimeout(() => {
                                setSuggestionsOpen(false);
                                setActiveSuggestionIndex(-1);
                            }, 150)
                        }
                        onKeyDown={(event) => {
                            if (kind === 'specializations' && specializationSuggestions.length > 0) {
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
                            if (kind === 'specializations' && event.key === 'Escape') {
                                setSuggestionsOpen(false);
                                setActiveSuggestionIndex(-1);
                                return;
                            }
                            if (event.key === 'Enter') void load();
                        }}
                        className="h-full min-h-12 w-full border-0 bg-transparent px-4 text-sm outline-none focus:border-0 focus:ring-0"
                        placeholder={`Search ${categoryLabel.toLowerCase()}`}
                    />
                    {kind === 'specializations' && suggestionsOpen && specializationSuggestions.length > 0 && (
                        <ul
                            id="root-specialization-suggestions"
                            className="absolute left-0 right-0 top-full z-20 max-h-64 overflow-auto rounded-b-lg border border-slate-200 bg-white py-1 shadow-lg"
                            role="listbox"
                            aria-label="Network specialization suggestions"
                        >
                            {specializationSuggestions.map((suggestion, index) => (
                                <li key={suggestion} role="presentation">
                                    <button
                                        id={`root-specialization-suggestion-${index}`}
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
                        value={kind}
                        onChange={(value) => {
                            controller.current?.abort();
                            setKind(value as Kind);
                            setResults([]);
                            setSearched(false);
                            setError('');
                            setSuggestionsOpen(false);
                            setActiveSuggestionIndex(-1);
                        }}
                        placeholder="Search Category"
                        searchPlaceholder="Search Categories"
                        options={categories.map(([value, label]) => ({
                            value,
                            label,
                            description:
                                value === 'specializations'
                                    ? 'Find doctors across the network by specialization'
                                    : `Search all ${label.toLowerCase()}`,
                        }))}
                    />
                </div>
                <button
                    type="button"
                    onClick={() => void load()}
                    disabled={query.trim().length < 3 || loading}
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
                <section className="mt-6 rounded border border-slate-200 bg-white p-5">
                    <h2 className="font-extrabold text-ink">{categoryLabel} Across The Network</h2>
                    <div className="mt-3 divide-y divide-slate-100">
                        {results.map((row, index) => (
                            <article key={`${row.id ?? index}`} className="py-4">
                                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
                                    {categoryLabel}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setSelected(row)}
                                    className="mt-1 block rounded bg-transparent text-left text-lg font-extrabold text-clinical underline decoration-teal-200 underline-offset-4 hover:text-teal-900 hover:decoration-teal-500 focus-visible:outline-teal-700"
                                >
                                    {title(row)}
                                </button>
                                {typeof row.email === 'string' ? (
                                    <EmailAddress email={row.email} />
                                ) : (
                                    <p className="text-sm text-slate-600">
                                        {String(row.facilityName ?? row.specialization ?? '')}
                                    </p>
                                )}
                            </article>
                        ))}
                    </div>
                </section>
            )}
            {!loading && !error && searched && results.length === 0 && (
                <p role="status" className="mt-6 rounded border border-slate-200 bg-white p-5 text-sm text-slate-600">
                    No {categoryLabel.toLowerCase()} found. Try another search.
                </p>
            )}
            {selected && (
                <Modal title={title(selected)} size="large" onClose={() => setSelected(null)}>
                    <div className="mb-5 rounded border border-teal-100 bg-mint/60 p-4">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-700">
                            Network directory record
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                            Review the available {categoryLabel.toLowerCase()} details across MedQueue Flow.
                        </p>
                    </div>
                    <RecordDetailSection eyebrow={`${categoryLabel} · Network Record`} title="Record Details">
                        <RecordDetailGrid
                            items={[
                                { label: 'Directory', value: `${categoryLabel} · Network-wide` },
                                ...(selected.id == null
                                    ? []
                                    : [{ label: 'Record ID', value: String(selected.id), emphasis: 'code' as const }]),
                                ...Object.entries(selected)
                                    .filter(([key]) => key !== 'id')
                                    .map(([key, value]) => ({
                                        label:
                                            key === 'avatarUrl' || key === 'avatar_url'
                                                ? 'Photo'
                                                : humanizeRecordKey(key),
                                        value:
                                            (key === 'avatarUrl' || key === 'avatar_url') &&
                                            typeof value === 'string' ? (
                                                <UserAvatar
                                                    avatarUrl={value}
                                                    name={title(selected) || 'User'}
                                                    size="md"
                                                    token={current.token}
                                                />
                                            ) : (
                                                String(value ?? '—')
                                            ),
                                        emphasis: 'standard' as const,
                                    })),
                            ]}
                        />
                    </RecordDetailSection>
                </Modal>
            )}
        </>
    );
}
