import type { ReactNode } from 'react';
import { PageActions, RefreshListButton } from '../../shared/components';

/**
 * Defines the props type.
 * @example
 * const value: Props = undefined as Props;
 */

type Props = {
    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents description.
     * @type {string}
     * @example
     * description: undefined
     */

    description: string;

    /**
     * Represents query.
     * @type {string}
     * @example
     * query: undefined
     */

    query: string;

    /**
     * Represents on Query Change.
     * @type {(value: string) => void}
     * @example
     * onQueryChange: undefined
     */

    onQueryChange: (value: string) => void;

    /** Optional text for the directory search input. */
    searchPlaceholder?: string;

    /** Optional controls displayed immediately before the directory search field. */
    actions?: ReactNode;

    /** Reloads the directory without changing its filters or page. */
    onRefresh?: () => void;

    /** Indicates a pending list refresh. */
    refreshing?: boolean;

    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */

    children: ReactNode;
};

/** Displays the consistent root directory header and search field. */
export default function RootDirectoryHeader({
    title,
    description,
    query,
    onQueryChange,
    searchPlaceholder,
    actions,
    onRefresh,
    refreshing,
    children,
}: Props) {
    return (
        <div>
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            Database-Wide Directory
                        </p>
                        <h1 className="mt-1 text-3xl font-extrabold">{title}</h1>
                        <p className="mt-2 text-sm text-slate-500">{description}</p>
                    </div>
                </div>
            </section>
            <PageActions
                attached
                search={
                    <input
                        value={query}
                        onChange={(event) => onQueryChange(event.target.value)}
                        className="min-h-10 w-full rounded border border-slate-200 bg-white px-3 text-sm sm:w-[22rem]"
                        placeholder={searchPlaceholder ?? `Search ${title.toLowerCase()}`}
                        aria-label={`Search ${title}`}
                    />
                }
            >
                {actions}
                {onRefresh && <RefreshListButton onClick={onRefresh} loading={refreshing} />}
            </PageActions>
            <div className="mt-6 space-y-4">{children}</div>
        </div>
    );
}
