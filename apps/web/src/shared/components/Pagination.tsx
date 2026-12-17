import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';

type PaginationProps = {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    totalLabel?: string;
    children?: ReactNode;
};

/** Renders bounded previous/next controls and an accessible page-number input. */
export function Pagination({ page, totalPages, onPageChange, totalLabel, children }: PaginationProps) {
    const safeTotalPages = Math.max(1, totalPages);
    const [pageInput, setPageInput] = useState(String(page));

    useEffect(() => {
        setPageInput(String(page));
    }, [page]);

    const commitPage = () => {
        const requestedPage = Number.parseInt(pageInput, 10);
        const nextPage = Number.isFinite(requestedPage) ? Math.min(Math.max(requestedPage, 1), safeTotalPages) : page;
        setPageInput(String(nextPage));
        if (nextPage !== page) onPageChange(nextPage);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            commitPage();
        }
    };

    return (
        <nav
            aria-label="Pagination"
            className="portal-pagination flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
            {totalLabel && <p className="min-h-9 content-center text-slate-500 tabular-nums">{totalLabel}</p>}
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {children}
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => onPageChange(page - 1)}
                        className="min-h-9 rounded border border-slate-700 bg-slate-700 px-3 text-xs font-bold text-white transition hover:border-slate-800 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Previous
                    </button>
                    <label className="flex min-h-9 items-center gap-1.5 text-xs font-medium text-slate-700">
                        <span>Page</span>
                        <input
                            aria-label={`Page number, from 1 to ${safeTotalPages}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={safeTotalPages}
                            value={pageInput}
                            onChange={(event) => setPageInput(event.target.value)}
                            onBlur={commitPage}
                            onKeyDown={handleKeyDown}
                            className="portal-pagination__input min-h-9 w-14 rounded border border-slate-300 bg-white px-2 text-center text-xs font-bold tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        />
                        <span>of {safeTotalPages}</span>
                    </label>
                    <button
                        type="button"
                        disabled={page >= safeTotalPages}
                        onClick={() => onPageChange(page + 1)}
                        className="min-h-9 rounded border border-slate-700 bg-slate-700 px-3 text-xs font-bold text-white transition hover:border-slate-800 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Next
                    </button>
                </div>
            </div>
        </nav>
    );
}
