import { actionButtonClass } from './actionButtonClass';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IconBuildingHospital, IconLayoutGrid, IconList } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { request } from '../../api';
import { LoadingState, Notice } from './index';
import {
    type CareSearchAudience,
    careSearchEndpoint,
    type CareSearchResult,
    type CareSearchScope,
    mapCareResults,
    patientBookingPath,
} from '../../utils/careDirectory';
import SearchableDropdown from './SearchableDropdown';
import Modal from './Modal';

/** Shows the public care directory fields for a selected doctor or facility. @example <CareResultDialog result={result} onClose={close} /> */
function CareResultDialog({
    result,
    onClose,
}: {
    /**
     * Represents result.
     * @type {CareSearchResult}
     * @example
     * result: undefined
     */
    result: CareSearchResult;
    /**
     * Represents on Close.
     * @type {() => void}
     * @example
     * onClose: undefined
     */
    onClose: () => void;
}) {
    return (
        <Modal title={result.title} onClose={onClose}>
            <p className="font-mono text-xs uppercase tracking-widest text-teal-700">{result.type} Details</p>
            {result.facts.length > 0 ? (
                <dl className="mt-6 grid gap-3">
                    {result.facts.map(({ label, value }) => (
                        <div key={label} className="rounded border border-teal-100 bg-mint/60 px-4 py-3">
                            <dt className="text-xs font-extrabold uppercase tracking-wide text-teal-800">{label}</dt>
                            <dd className="mt-1 break-words text-sm leading-6 text-ink">{value}</dd>
                        </div>
                    ))}
                </dl>
            ) : (
                <p className="mt-5 text-sm text-slate-600">More details are not available for this result.</p>
            )}
        </Modal>
    );
}

/** Renders a directory result as a concise clinical-profile or facility-building card. @example <CareResultCard result={result} onSelect={openDetails} /> */
function CareResultCard({
    result,
    onSelect,
    onBook,
}: {
    /**
     * Represents result.
     * @type {CareSearchResult}
     * @example
     * result: undefined
     */

    result: CareSearchResult;

    /**
     * Represents on Select.
     * @type {(trigger: HTMLButtonElement) => void}
     * @example
     * onSelect: undefined
     */

    onSelect: (trigger: HTMLButtonElement) => void;

    /** Starts an appointment request for this patient-facing search result. */
    onBook?: () => void;
}) {
    /**
     * Stores is Doctor for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const isDoctor = value;
     */

    const isDoctor = result.type === 'Doctor';

    /**
     * Stores initials for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const initials = value;
     */

    const initials = result.title
        .replace(/^Dr\.\s*/i, '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('');

    return (
        <article
            className={`w-full self-start rounded border bg-white p-5 ${isDoctor ? 'border-teal-200' : 'border-slate-200'}`}
        >
            <div className="flex items-start gap-4">
                <div
                    aria-hidden="true"
                    className={`grid size-12 shrink-0 place-items-center rounded text-sm font-extrabold ${
                        isDoctor ? 'bg-clinical text-white' : 'bg-mint text-teal-800'
                    }`}
                >
                    {isDoctor ? initials || 'MD' : <IconBuildingHospital className="size-6" stroke={1.8} />}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs font-medium uppercase text-teal-700">
                        {isDoctor ? 'Medical Profile' : 'Care Facility'}
                    </p>
                    <button
                        type="button"
                        onClick={(event) => onSelect(event.currentTarget)}
                        className="mt-1 block rounded bg-transparent text-left text-lg font-extrabold text-ink underline decoration-teal-200 underline-offset-4 hover:text-clinical hover:decoration-teal-500"
                    >
                        {result.title}
                    </button>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{result.detail}</p>
                </div>
            </div>
            {result.facts.length > 0 && (
                <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4">
                    {result.facts.slice(0, 2).map(({ label, value }) => (
                        <div key={label} className="grid gap-0.5">
                            <dt className="text-xs font-extrabold uppercase text-teal-800">{label}</dt>
                            <dd className="line-clamp-2 text-sm font-medium leading-5 text-ink">{value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            {onBook && (
                <button
                    type="button"
                    onClick={onBook}
                    className="mt-5 min-h-10 w-full rounded bg-clinical px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                    Book now
                </button>
            )}
        </article>
    );
}

/**
 * Provides a privacy-safe doctor/facility care search for public and patient pages.
 * @example <CareDirectorySearch audience="public" />
 */
export default function CareDirectorySearch({
    token,
    audience,
    onPatientBook,
}: {
    /**
     * Represents token.
     * @type {string | undefined}
     * @example
     * token: undefined
     */
    token?: string;
    /**
     * Represents audience.
     * @type {CareSearchAudience}
     * @example
     * audience: undefined
     */
    audience: CareSearchAudience;
    /** Opens a patient booking flow without leaving the current page. */
    onPatientBook?: (result: CareSearchResult, scope: CareSearchScope) => void;
}) {
    const navigate = useNavigate();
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
     * Stores [scope, set Scope] for the current UI state or rendering flow.
     * @type {[CareSearchScope, import("react").Dispatch<import("react").SetStateAction<CareSearchScope>>]}
     * @example
     * const [scope, setScope] = value;
     */

    const [scope, setScope] = useState<CareSearchScope>('facility');

    /**
     * Stores [result View, set Result View] for the current UI state or rendering flow.
     * @type {["list" | "cards", import("react").Dispatch<import("react").SetStateAction<"list" | "cards">>]}
     * @example
     * const [resultView, setResultView] = value;
     */

    const [resultView, setResultView] = useState<'list' | 'cards'>('cards');

    /**
     * Stores [results, set Results] for the current UI state or rendering flow.
     * @type {[CareSearchResult[], import("react").Dispatch<import("react").SetStateAction<CareSearchResult[]>>]}
     * @example
     * const [results, setResults] = value;
     */

    const [results, setResults] = useState<CareSearchResult[]>([]);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);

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
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[CareSearchResult | null, import("react").Dispatch<import("react").SetStateAction<CareSearchResult | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<CareSearchResult | null>(null);

    /**
     * Stores submit Controller for the current UI state or rendering flow.
     * @type {import("react").RefObject<AbortController | null>}
     * @example
     * const submitController = value;
     */

    const submitController = useRef<AbortController | null>(null);

    /**
     * Stores result Trigger for the current UI state or rendering flow.
     * @type {import("react").RefObject<HTMLButtonElement | null>}
     * @example
     * const resultTrigger = value;
     */

    const resultTrigger = useRef<HTMLButtonElement | null>(null);

    /**
     * Performs the close Details operation.
     * @returns () => void, the result of the operation.
     * @example
     * closeDetails()
     */

    const closeDetails = () => {
        setSelected(null);
        resultTrigger.current?.focus();
    };

    useEffect(() => {
        if (scope !== 'specialization') {
            return;
        }
        const controller = new AbortController();
        request<{ data: Array<{ name: string }> }>(`/public/specializations?q=${encodeURIComponent(query)}`, {
            signal: controller.signal,
        })
            .then(({ data }) => setSpecializationSuggestions(data.map((item) => item.name)))
            .catch(() => setSpecializationSuggestions([]));
        return () => controller.abort();
    }, [query, scope]);

    const runSearch = useCallback(
        (term: string, searchScope: CareSearchScope) => {
            submitController.current?.abort();
            const controller = new AbortController();
            submitController.current = controller;
            return request<{ data: Array<Record<string, unknown>> }>(careSearchEndpoint(audience, term, searchScope), {
                token,
                signal: controller.signal,
            })
                .then((response) => {
                    if (controller.signal.aborted) return;
                    setResults(mapCareResults(response.data, searchScope));
                    setSearched(true);
                })
                .catch((cause) => {
                    if (controller.signal.aborted) return;
                    setResults([]);
                    setError(cause instanceof Error ? cause.message : 'Unable to search the care directory.');
                })
                .finally(() => {
                    if (!controller.signal.aborted && submitController.current === controller) {
                        submitController.current = null;
                        setLoading(false);
                    }
                });
        },
        [audience, token],
    );

    useEffect(() => {
        void runSearch('', 'facility');
        return () => submitController.current?.abort();
    }, [runSearch]);

    const submit = (searchText = query) => {
        const term = searchText.trim();
        if (term.length > 0 && term.length < 3) return;
        const searchScope = audience === 'public' && term.length === 0 ? 'facility' : scope;
        setScope(searchScope);
        setLoading(true);
        setError('');
        setSearched(false);
        return runSearch(term, searchScope);
    };

    const selectSpecialization = (suggestion: string) => {
        setQuery(suggestion);
        setSuggestionsOpen(false);
        setActiveSuggestionIndex(-1);
        void submit(suggestion);
    };

    const canSubmit = audience === 'patient' || query.trim().length === 0 || query.trim().length >= 3;

    return (
        <div className={audience === 'patient' ? 'patient-care-directory' : undefined}>
            <div className="mt-8 flex min-h-14 flex-wrap items-stretch rounded border border-slate-300 bg-white transition-shadow focus-within:border-clinical focus-within:shadow-[0_0_0_4px_rgb(15_118_110_/_0.10)] sm:flex-nowrap">
                <div className="relative flex w-full min-w-0 items-center sm:w-auto sm:flex-1">
                    <input
                        type="search"
                        autoComplete="off"
                        aria-label={`Search ${scope === 'facility' ? 'facilities' : scope === 'specialization' ? 'doctor specializations' : 'doctors'}`}
                        aria-autocomplete={scope === 'specialization' ? 'list' : undefined}
                        aria-expanded={scope === 'specialization' ? suggestionsOpen : undefined}
                        aria-controls={scope === 'specialization' ? 'care-specialization-suggestions' : undefined}
                        aria-activedescendant={
                            scope === 'specialization' &&
                            activeSuggestionIndex >= 0 &&
                            activeSuggestionIndex < specializationSuggestions.length
                                ? `care-specialization-suggestion-${activeSuggestionIndex}`
                                : undefined
                        }
                        value={query}
                        onChange={(event) => {
                            submitController.current?.abort();
                            submitController.current = null;
                            setQuery(event.target.value);
                            setResults([]);
                            setSearched(false);
                            setError('');
                            setLoading(false);
                            setSuggestionsOpen(scope === 'specialization');
                            setActiveSuggestionIndex(-1);
                            setSpecializationSuggestions([]);
                        }}
                        onFocus={() => {
                            setSuggestionsOpen(scope === 'specialization');
                            setActiveSuggestionIndex(-1);
                        }}
                        onBlur={() =>
                            window.setTimeout(() => {
                                setSuggestionsOpen(false);
                                setActiveSuggestionIndex(-1);
                            }, 150)
                        }
                        onKeyDown={(event) => {
                            if (scope === 'specialization' && specializationSuggestions.length > 0) {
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
                            if (scope === 'specialization' && event.key === 'Escape') {
                                setSuggestionsOpen(false);
                                setActiveSuggestionIndex(-1);
                                return;
                            }
                            if (event.key === 'Enter') void submit();
                        }}
                        placeholder={
                            scope === 'facility'
                                ? 'Search facilities'
                                : scope === 'specialization'
                                  ? 'Search doctor specializations'
                                  : 'Search doctor names or specialties'
                        }
                        className="h-full min-h-12 w-full border-0 bg-transparent px-4 text-sm outline-none placeholder:text-slate-500 focus:border-0 focus:ring-0 focus:outline-none"
                    />
                    {scope === 'specialization' && suggestionsOpen && specializationSuggestions.length > 0 && (
                        <ul
                            id="care-specialization-suggestions"
                            className="absolute left-0 right-0 top-full z-20 max-h-64 overflow-auto rounded-b-lg border border-slate-200 bg-white py-1 shadow-lg"
                            role="listbox"
                            aria-label="Specialization suggestions"
                        >
                            {specializationSuggestions.map((suggestion, index) => (
                                <li key={suggestion} role="presentation">
                                    <button
                                        id={`care-specialization-suggestion-${index}`}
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
                <div className="w-full border-t border-slate-200 sm:w-48 sm:border-l sm:border-t-0">
                    <SearchableDropdown
                        variant="integrated"
                        value={scope}
                        onChange={(value) => {
                            submitController.current?.abort();
                            submitController.current = null;
                            setScope(value as CareSearchScope);
                            setResults([]);
                            setSearched(false);
                            setError('');
                            setLoading(false);
                            setSuggestionsOpen(false);
                            setActiveSuggestionIndex(-1);
                        }}
                        placeholder="Search care"
                        searchPlaceholder="Search types"
                        options={[
                            { value: 'doctor', label: 'Doctors', description: 'Find specialists and available care' },
                            {
                                value: 'specialization',
                                label: 'Specializations',
                                description: 'Find doctors by specialization',
                            },
                            {
                                value: 'facility',
                                label: 'Facilities',
                                description: 'Find hospitals, RHUs, and clinics',
                            },
                        ]}
                    />
                </div>
                <button
                    type="button"
                    onClick={() => void submit()}
                    disabled={!canSubmit || loading}
                    className={`${actionButtonClass()} m-1 flex-1 sm:flex-none`}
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
                    <LoadingState label="Loading search results" />
                </div>
            )}
            {!loading && !error && results.length > 0 && (
                <section className="mt-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="font-mono text-xs font-medium uppercase text-teal-700">Care Directory</p>
                            <h2 className="mt-1 text-xl font-extrabold text-ink">Search Results</h2>
                        </div>
                        <div
                            role="group"
                            aria-label="Search result display"
                            className="flex overflow-hidden rounded border border-slate-300"
                        >
                            <button
                                type="button"
                                aria-label="Display search results as cards"
                                aria-pressed={resultView === 'cards'}
                                className={`grid min-h-9 min-w-9 place-items-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-800 ${
                                    resultView === 'cards'
                                        ? 'bg-clinical text-white'
                                        : 'bg-white text-slate-600 hover:bg-mint hover:text-teal-900'
                                }`}
                                onClick={() => setResultView('cards')}
                            >
                                <IconLayoutGrid aria-hidden="true" className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                aria-label="Display search results as a list"
                                aria-pressed={resultView === 'list'}
                                className={`grid min-h-9 min-w-9 place-items-center border-l border-slate-300 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-800 ${
                                    resultView === 'list'
                                        ? 'bg-clinical text-white'
                                        : 'bg-white text-slate-600 hover:bg-mint hover:text-teal-900'
                                }`}
                                onClick={() => setResultView('list')}
                            >
                                <IconList aria-hidden="true" className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                    <div
                        className={
                            resultView === 'cards'
                                ? 'mt-5 columns-1 gap-4 sm:columns-2 xl:columns-3 [&>article]:mb-4 [&>article]:break-inside-avoid'
                                : 'mt-4 grid gap-4'
                        }
                    >
                        {results.map((item, index) => (
                            <CareResultCard
                                key={`${item.type}-${item.title}-${index}`}
                                result={item}
                                onSelect={(trigger) => {
                                    resultTrigger.current = trigger;
                                    setSelected(item);
                                }}
                                onBook={
                                    audience === 'patient'
                                        ? () =>
                                              onPatientBook
                                                  ? onPatientBook(item, scope)
                                                  : navigate(patientBookingPath(item, scope))
                                        : undefined
                                }
                            />
                        ))}
                    </div>
                </section>
            )}
            {!loading && !error && searched && results.length === 0 && (
                <p role="status" className="mt-6 rounded border border-slate-200 bg-white p-5 text-sm text-slate-600">
                    No {scope === 'facility' ? 'facilities' : 'doctors'} found. Try another{' '}
                    {scope === 'specialization' ? 'specialization' : 'name or location'}.
                </p>
            )}
            {selected && <CareResultDialog result={selected} onClose={closeDetails} />}
        </div>
    );
}
