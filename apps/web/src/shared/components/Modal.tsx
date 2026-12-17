import { actionButtonClass } from './actionButtonClass';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Defines the modal Props type.
 * @example
 * const value: ModalProps = undefined as ModalProps;
 */

type ModalProps = {
    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents on Close.
     * @type {() => void}
     * @example
     * onClose: undefined
     */

    onClose: () => void;

    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */

    children: ReactNode;

    /**
     * Represents footer Actions.
     * @type {ReactNode}
     * @example
     * footerActions: undefined
     */

    footerActions?: ReactNode;

    /**
     * Represents close Label.
     * @type {string | undefined}
     * @example
     * closeLabel: undefined
     */

    closeLabel?: string;

    /**
     * Represents role.
     * @type {"dialog" | "alertdialog" | undefined}
     * @example
     * role: undefined
     */

    role?: 'dialog' | 'alertdialog';

    /**
     * Represents size.
     * @type {"full" | "large" | "medium" | "small" | undefined}
     * @example
     * size: undefined
     */

    size?: 'full' | 'xl' | 'large' | 'medium' | 'small';

    /**
     * Represents header Prefix.
     * @type {ReactNode}
     * @example
     * headerPrefix: undefined
     */

    headerPrefix?: ReactNode;

    /** Shows a live footer progress indicator while a form request is in flight. */
    isSubmitting?: boolean;

    /** Keeps the modal body fixed so a child workspace can own its own scrolling region. */
    bodyScrollable?: boolean;

    /** Adds layout classes to the modal body. */
    bodyClassName?: string;

    /** Adds layout classes to the modal panel. */
    panelClassName?: string;
};

/** Shared accessible dialog with a fixed header/footer and independently scrolling body. @example <Modal title="Details" onClose={close}>Details</Modal> */
export default function Modal({
    title,
    onClose,
    children,
    footerActions,
    closeLabel = 'Close',
    role = 'dialog',
    size = 'medium',
    headerPrefix,
    isSubmitting = false,
    bodyScrollable = true,
    bodyClassName = '',
    panelClassName = '',
}: ModalProps) {
    /**
     * Stores title Id for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const titleId = value;
     */

    const titleId = useId();

    /**
     * Stores close Button for the current UI state or rendering flow.
     * @type {import("react").RefObject<HTMLButtonElement | null>}
     * @example
     * const closeButton = value;
     */

    const closeButton = useRef<HTMLButtonElement>(null);

    /**
     * Stores panel for the current UI state or rendering flow.
     * @type {import("react").RefObject<HTMLElement | null>}
     * @example
     * const panel = value;
     */

    const panel = useRef<HTMLElement>(null);

    /**
     * Stores close Ref for the current UI state or rendering flow.
     * @type {import("react").RefObject<() => void>}
     * @example
     * const closeRef = value;
     */

    const closeRef = useRef(onClose);
    const isSubmittingRef = useRef(isSubmitting);
    const [isVisible, setIsVisible] = useState(false);
    const closingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const requestClose = useCallback(() => {
        if (isSubmittingRef.current || closingTimer.current) return;
        setIsVisible(false);
        closingTimer.current = setTimeout(() => closeRef.current(), 180);
    }, []);

    useEffect(() => {
        closeRef.current = onClose;
        isSubmittingRef.current = isSubmitting;
    }, [isSubmitting, onClose]);

    useEffect(() => {
        const frame = requestAnimationFrame(() => setIsVisible(true));
        /**
         * Stores previous Focus for the current UI state or rendering flow.
         * @type {HTMLElement | null}
         * @example
         * const previousFocus = value;
         */

        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        closeButton.current?.focus();

        /**
         * Performs the on Key Down operation.
         * @param event - KeyboardEvent, used as input for event.
         * @returns (event: KeyboardEvent) => void, the result of the operation.
         * @example
         * onKeyDown()
         */

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                requestClose();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            cancelAnimationFrame(frame);
            if (closingTimer.current) clearTimeout(closingTimer.current);
            previousFocus?.focus();
        };
    }, [requestClose]);

    /**
     * Stores size Class for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const sizeClass = value;
     */

    const isFullscreen = size === 'full';
    const sizeClass = {
        full: 'h-dvh w-screen max-w-none',
        xl: 'w-full max-w-6xl',
        large: 'w-full md:w-1/2',
        medium: 'w-full md:w-2/5',
        small: 'w-full md:w-[30%]',
    }[size];
    return createPortal(
        <div
            className={`portal-modal fixed inset-0 z-[100] grid bg-slate-950/45 transition-opacity duration-180 motion-reduce:transition-none ${
                isFullscreen ? 'place-items-stretch p-0' : 'place-items-center p-4 sm:p-5'
            } ${isVisible ? 'opacity-100' : 'opacity-0'}`}
            role="presentation"
        >
            <section
                ref={panel}
                role={role}
                aria-modal="true"
                aria-labelledby={titleId}
                className={`portal-modal__panel flex min-h-0 w-full flex-col ${isFullscreen ? 'max-h-none rounded-none border-0 shadow-none' : 'max-h-[90dvh] rounded-md border border-slate-200 shadow-2xl'} ${sizeClass} ${panelClassName} overflow-hidden bg-white transition-[opacity,transform] duration-180 motion-reduce:transition-none ${
                    isVisible ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-2 scale-[0.985] opacity-0'
                }`}
                onKeyDown={(event) => {
                    if (event.key !== 'Tab') return;

                    /**
                     * Stores controls for the current UI state or rendering flow.
                     * @type {HTMLElement[]}
                     * @example
                     * const controls = value;
                     */

                    const controls = Array.from(
                        panel.current?.querySelectorAll<HTMLElement>(
                            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
                        ) ?? [],
                    ).filter((control) => control.getClientRects().length > 0);

                    /**
                     * Stores first for the current UI state or rendering flow.
                     * @type {HTMLElement}
                     * @example
                     * const first = value;
                     */

                    const first = controls[0];

                    /**
                     * Stores last for the current UI state or rendering flow.
                     * @type {HTMLElement | undefined}
                     * @example
                     * const last = value;
                     */

                    const last = controls.at(-1);
                    if (!first || !last) return;
                    if (event.shiftKey && document.activeElement === first) {
                        event.preventDefault();
                        last.focus();
                    } else if (!event.shiftKey && document.activeElement === last) {
                        event.preventDefault();
                        first.focus();
                    }
                }}
            >
                <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7 sm:py-5">
                    <div className="flex min-w-0 items-center gap-3">
                        {headerPrefix}
                        <h2
                            id={titleId}
                            className="min-w-0 text-balance text-xl font-extrabold leading-tight text-slate-900"
                        >
                            {title}
                        </h2>
                    </div>
                    <button
                        ref={closeButton}
                        type="button"
                        aria-label={`Close ${title}`}
                        onClick={requestClose}
                        disabled={isSubmitting}
                        className="grid size-11 shrink-0 place-items-center rounded border border-transparent text-3xl leading-none text-slate-600 transition-colors hover:border-slate-200 hover:bg-slate-50 hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                </header>
                <div
                    className={`${
                        bodyScrollable
                            ? 'min-h-0 overflow-auto overscroll-contain bg-slate-50/70 px-5 py-6 text-[15px] leading-6 text-slate-700 sm:px-7'
                            : 'flex min-h-0 flex-1 overflow-hidden bg-slate-50/70 text-[15px] leading-6 text-slate-700'
                    } ${bodyClassName}`}
                >
                    {children}
                </div>
                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:px-7">
                    <div aria-live="polite" className="min-h-5">
                        {isSubmitting && (
                            <span
                                role="status"
                                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600"
                            >
                                <span
                                    aria-hidden="true"
                                    className="size-3 animate-spin rounded-full border-2 border-teal-700 border-t-transparent motion-reduce:animate-none"
                                />
                                Saving changes…
                            </span>
                        )}
                    </div>
                    <div className="ml-auto flex flex-wrap justify-end gap-2">
                        <button
                            type="button"
                            onClick={requestClose}
                            disabled={isSubmitting}
                            className={actionButtonClass('secondary')}
                        >
                            {closeLabel}
                        </button>
                        {footerActions}
                    </div>
                </footer>
            </section>
        </div>,
        document.body,
    );
}
