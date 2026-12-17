import { type MouseEvent, useEffect, useState } from 'react';

/**
 * Displays a copyable email address within dense layouts without letting it widen a listing.
 *
 * @example
 * <EmailAddress email="patient@example.com" />
 */
export function EmailAddress({
    email,
}: {
    /** Email address to display, expose through the native hover tooltip, and copy on activation. */
    email: string;
}) {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timeout = window.setTimeout(() => setCopied(false), 1600);
        return () => window.clearTimeout(timeout);
    }, [copied]);

    const copyEmail = async (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        try {
            await navigator.clipboard.writeText(email);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    return (
        <span className="relative inline-flex max-w-full items-center">
            <button
                type="button"
                title={`Copy ${email}`}
                aria-label={`Copy ${email}`}
                onClick={copyEmail}
                className="block max-w-64 truncate text-left text-teal-800 underline decoration-teal-300 underline-offset-4 hover:text-teal-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
                {email}
            </button>
            {copied && (
                <span
                    role="status"
                    aria-live="polite"
                    className="absolute left-full z-10 ml-2 whitespace-nowrap rounded bg-slate-800 px-2 py-1 text-xs font-bold text-white shadow-sm"
                >
                    Copied
                </span>
            )}
        </span>
    );
}
