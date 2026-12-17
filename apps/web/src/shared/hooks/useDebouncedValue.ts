import { useEffect, useState } from 'react';

/**
 * Delays an observable value until updates have settled for the supplied interval.
 *
 * @example
 * const deferredQuery = useDebouncedValue(query);
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const timeout = window.setTimeout(() => setDebouncedValue(value), delay);
        return () => window.clearTimeout(timeout);
    }, [delay, value]);

    return debouncedValue;
}
