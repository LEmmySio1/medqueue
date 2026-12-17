import { type ReactNode, useState } from 'react';
import { IconAlertTriangle, IconCircleCheck, IconCircleX, IconInfoCircle, IconX } from '@tabler/icons-react';

/**
 * Defines the notice Tone type.
 * @example
 * const value: NoticeTone = undefined as NoticeTone;
 */

export type NoticeTone = 'success' | 'warning' | 'danger' | 'info';

/**
 * Stores tone Classes for the current UI state or rendering flow.
 * @type {Record<NoticeTone, string>}
 * @example
 * const toneClasses = value;
 */

const toneClasses: Record<NoticeTone, string> = {
    success: 'border-emerald-100 bg-emerald-50/70 text-emerald-800',
    warning: 'border-amber-100 bg-amber-50/70 text-amber-900',
    danger: 'border-red-100 bg-red-50/70 text-red-800',
    info: 'border-sky-100 bg-sky-50/70 text-sky-800',
};

/**
 * Renders the notice Icon interface.
 * @param { tone } - { tone: NoticeTone; }, used as input for { tone }.
 * @returns ({ tone }: { tone: NoticeTone; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <NoticeIcon />
 */

function NoticeIcon({
    tone,
}: {
    /**
     * Represents tone.
     * @type {NoticeTone}
     * @example
     * tone: undefined
     */
    tone: NoticeTone;
}) {
    const Icon =
        tone === 'success'
            ? IconCircleCheck
            : tone === 'warning'
              ? IconAlertTriangle
              : tone === 'danger'
                ? IconCircleX
                : IconInfoCircle;
    return <Icon aria-hidden="true" className="mt-0.4 size-5 shrink-0" />;
} /**
 * Defines the notice Props type.
 * @example
 * const value: NoticeProps = undefined as NoticeProps;
 */

type NoticeProps = {
    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */
    children: ReactNode;
    /**
     * Represents tone.
     * @type {NoticeTone | undefined}
     * @example
     * tone: undefined
     */
    tone?: NoticeTone;
    /**
     * Represents on Close.
     * @type {(() => void) | undefined}
     * @example
     * onClose: undefined
     */
    onClose?: () => void;
};

/** Renders a semantic status notice. @example <Notice tone="success">Saved</Notice> */
export function Notice({ children, tone = 'info', onClose = () => null }: NoticeProps) {
    /**
     * Stores [dismissed Content, set Dismissed Content] for the current UI state or rendering flow.
     * @type {[ReactNode, import("react").Dispatch<import("react").SetStateAction<ReactNode>>]}
     * @example
     * const [dismissedContent, setDismissedContent] = value;
     */

    const [dismissedContent, setDismissedContent] = useState<ReactNode>();
    if (dismissedContent === children) return null;

    return (
        <div
            role={tone === 'danger' ? 'alert' : 'status'}
            className={`portal-notice portal-notice--${tone} mb-3 flex items-start gap-3 rounded-[3px] border px-3.5 py-3 text-sm font-semibold leading-[1.4] ${toneClasses[tone]}`}
        >
            <NoticeIcon tone={tone} />
            <span className="min-w-0 flex-1 text-pretty">{children}</span>
            <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => {
                    onClose();
                    setDismissedContent(children);
                }}
                className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded text-large transition opacity-0.8 hover:opacity-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
                <IconX aria-hidden="true" className="size-4" />
            </button>
        </div>
    );
}

/** Renders a compact semantic status indicator. @example <StatusChip tone="warning">Pending</StatusChip> */
export function StatusChip({
    children,
    tone = 'info',
}: {
    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */
    children: ReactNode;
    /**
     * Represents tone.
     * @type {NoticeTone | undefined}
     * @example
     * tone: undefined
     */
    tone?: NoticeTone;
}) {
    return (
        <span
            className={`portal-status-chip portal-status-chip--${tone} inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[.04em] ${toneClasses[tone]}`}
        >
            {children}
        </span>
    );
}
