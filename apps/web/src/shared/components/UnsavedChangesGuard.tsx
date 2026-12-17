import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { portalNavigationEvent } from '../../utils/portalNavigation';

/**
 * Warns portal users before leaving a page after editing a form.
 *
 * @example
 * <UnsavedChangesGuard />
 */
export function UnsavedChangesGuard() {
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [pendingHref, setPendingHref] = useState<string | null>(null);
    const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);
    const isConfirmedNavigation = useRef(false);
    const dirtyFormRef = useRef<HTMLFormElement | null>(null);

    useEffect(() => {
        const isDirty = () => hasUnsavedChanges || Boolean(document.querySelector('[data-unsaved-changes="true"]'));
        const markDirty = (event: Event) => {
            if (event.target instanceof Element && event.target.closest('[data-unsaved-changes]')) return;
            const form = event.target instanceof Element ? event.target.closest<HTMLFormElement>('form') : null;
            if (!form) return;
            dirtyFormRef.current = form;
            setHasUnsavedChanges(true);
        };
        const interceptNavigation = (event: MouseEvent) => {
            if (
                !isDirty() ||
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
            )
                return;
            const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
            if (!link || link.target || link.hasAttribute('download')) return;
            const destination = new URL(link.href, window.location.href);
            if (destination.origin !== window.location.origin || destination.href === window.location.href) return;
            event.preventDefault();
            event.stopPropagation();
            setPendingHref(destination.href);
        };
        const interceptPortalNavigation = (event: Event) => {
            if (!isDirty() || !(event instanceof CustomEvent) || typeof event.detail !== 'function') return;
            event.preventDefault();
            setPendingNavigation(() => event.detail);
        };
        const preventUnload = (event: BeforeUnloadEvent) => {
            if (!isDirty() || isConfirmedNavigation.current) return;
            event.preventDefault();
            event.returnValue = '';
        };

        document.addEventListener('input', markDirty, true);
        document.addEventListener('change', markDirty, true);
        document.addEventListener('click', interceptNavigation, true);
        window.addEventListener('beforeunload', preventUnload);
        window.addEventListener(portalNavigationEvent, interceptPortalNavigation);
        return () => {
            document.removeEventListener('input', markDirty, true);
            document.removeEventListener('change', markDirty, true);
            document.removeEventListener('click', interceptNavigation, true);
            window.removeEventListener('beforeunload', preventUnload);
            window.removeEventListener(portalNavigationEvent, interceptPortalNavigation);
        };
    }, [hasUnsavedChanges]);

    useEffect(() => {
        const clearDetachedDirtyForm = () => {
            const dirtyForm = dirtyFormRef.current;
            if (!dirtyForm || document.body.contains(dirtyForm)) return;
            dirtyFormRef.current = null;
            setHasUnsavedChanges(false);
            setPendingHref(null);
        };
        const observer = new MutationObserver(clearDetachedDirtyForm);
        observer.observe(document.body, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, []);

    return (
        <ConfirmDialog
            isOpen={Boolean(pendingHref || pendingNavigation)}
            title="Leave with unsaved changes?"
            description="You are about to leave this page. Any unsaved changes will be discarded."
            confirmLabel="Leave page"
            tone="warning"
            icon="!"
            onCancel={() => {
                setPendingHref(null);
                setPendingNavigation(null);
            }}
            onConfirm={() => {
                if (pendingNavigation) {
                    setPendingNavigation(null);
                    setHasUnsavedChanges(false);
                    pendingNavigation();
                    return;
                }
                if (!pendingHref) return;
                // This transition has already been confirmed in the shared dialog.
                // Set the ref synchronously because React state cannot remove the
                // beforeunload listener before location.assign starts navigation.
                isConfirmedNavigation.current = true;
                setHasUnsavedChanges(false);
                window.location.assign(pendingHref);
            }}
        />
    );
}
