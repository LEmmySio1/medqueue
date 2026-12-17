import { IconSearch } from '@tabler/icons-react';
import { isValidElement, type ReactNode } from 'react';

/** Groups page-level search, filters, and primary actions below a page header. */
export function PageActions({
    search,
    children,
    className = '',
    attached = false,
}: {
    /** A text input, anchored to the left edge of the control bar. */
    search?: ReactNode;
    /** Dropdown filters and page actions, aligned to the right edge of the control bar. */
    children?: ReactNode;
    className?: string;
    /** Visually joins the control bar to the page header immediately before it. */
    attached?: boolean;
}) {
    if (!search && !children) return null;

    const hasDirectSearchInput = isValidElement(search) && search.type === 'input';

    return (
        <div
            className={`portal-page-actions flex flex-col gap-2 border border-teal-900/10 bg-teal-50/65 p-2 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between ${attached ? 'portal-page-actions--attached rounded-b border-t-0' : 'rounded'} ${className}`.trim()}
        >
            {search && (
                <div
                    className={`portal-page-actions__search min-w-0 flex-1 sm:mr-auto sm:min-w-48 ${hasDirectSearchInput ? 'relative' : ''}`}
                >
                    {hasDirectSearchInput && (
                        <IconSearch
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-teal-700"
                        />
                    )}
                    {search}
                </div>
            )}
            {children && (
                <div className="flex min-w-0 max-w-full shrink-0 flex-wrap items-center gap-2 sm:ml-auto sm:justify-end">
                    {children}
                </div>
            )}
        </div>
    );
}
