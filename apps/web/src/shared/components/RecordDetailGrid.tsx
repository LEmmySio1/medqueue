import type { ReactNode } from 'react';
import type { RecordDetailItem } from './recordDetails';

/** Renders a consistent, document-style clinical record grid. @example <RecordDetailGrid items={[{ label: 'Status', value: 'Confirmed' }]} /> */
export function RecordDetailGrid({
    items,
    className = '',
}: {
    /**
     * Represents items.
     * @type {RecordDetailItem[]}
     * @example
     * items: undefined
     */
    items: RecordDetailItem[];
    /**
     * Represents class Name.
     * @type {string | undefined}
     * @example
     * className: undefined
     */
    className?: string;
}) {
    return (
        <dl className={`grid gap-x-8 sm:grid-cols-2 ${className}`.trim()}>
            {items.map(({ label, value, fullWidth, emphasis = 'standard' }) => (
                <div key={label} className={`min-w-0 py-3 ${fullWidth ? 'sm:col-span-2' : ''}`}>
                    <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                    <dd
                        className={`mt-1 break-words text-sm font-semibold leading-6 text-slate-900 ${
                            emphasis === 'metric'
                                ? 'text-xl font-extrabold text-teal-900 tabular-nums'
                                : emphasis === 'code'
                                  ? 'font-mono text-teal-900'
                                  : ''
                        }`}
                    >
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** Groups related detail fields with a clinical section heading. @example <RecordDetailSection eyebrow="Appointment">...</RecordDetailSection> */
export function RecordDetailSection({
    eyebrow,
    title,
    children,
    className = '',
}: {
    /**
     * Represents eyebrow.
     * @type {string}
     * @example
     * eyebrow: undefined
     */

    eyebrow: string;

    /**
     * Represents title.
     * @type {string | undefined}
     * @example
     * title: undefined
     */

    title?: string;

    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */

    children: ReactNode;

    /**
     * Represents class Name.
     * @type {string | undefined}
     * @example
     * className: undefined
     */

    className?: string;
}) {
    return (
        <section className={`border-t border-slate-200 pt-5 first:border-t-0 first:pt-0 ${className}`.trim()}>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-700">{eyebrow}</p>
            {title && <h3 className="mt-1 text-base font-extrabold text-slate-900">{title}</h3>}
            <div className={title ? 'mt-4' : 'mt-3'}>{children}</div>
        </section>
    );
}
