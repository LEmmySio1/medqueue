import { useState } from 'react';
import { Notice } from './Notice';

const noticeKey = 'medqueue.essential-storage-notice.v1';

/** Explains essential storage in a floating card that never covers portal navigation; dismissal is not consent. @example <CookieNotice /> */
export default function CookieNotice() {
    const [dismissed, setDismissed] = useState(() => {
        try {
            return sessionStorage.getItem(noticeKey) === 'dismissed';
        } catch {
            return false;
        }
    });
    if (dismissed) return null;
    return (
        <aside
            aria-label="Cookies and browser storage"
            className="fixed inset-x-3 bottom-16 z-[70] shadow-lg sm:inset-x-auto sm:right-4 sm:max-w-md print:hidden"
        >
            <Notice
                onClose={() => {
                    setDismissed(true);
                    try {
                        sessionStorage.setItem(noticeKey, 'dismissed');
                    } catch {
                        // Dismissal still works when browser storage is unavailable.
                    }
                }}
            >
                MedQueue Flow uses cookies and browser storage for sign-in, preferences, and offline app files.{' '}
                <a
                    href="/privacy#cookies-and-browser-storage"
                    className="underline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                    Read the privacy policy
                </a>
                .
            </Notice>
        </aside>
    );
}
