import type { ReactNode } from 'react';

/** Defines the visual intent available to shared alerts. */
export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

const variantClasses: Record<AlertVariant, string> = {
    info: 'border-sky-200 bg-sky-50 text-sky-950',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    warning: 'border-amber-300 bg-amber-50 text-amber-950',
    danger: 'border-red-200 bg-red-50 text-red-950',
};

/** Renders a reusable semantic alert with caller-controlled content and icon. @example <Alert title="Attention" icon={<span>!</span>}>Review the queue.</Alert> */
export function Alert({
    action,
    children,
    icon,
    title,
    variant = 'info',
}: {
    action?: ReactNode;
    children: ReactNode;
    icon?: ReactNode;
    title?: ReactNode;
    variant?: AlertVariant;
}) {
    return (
        <section
            role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
            className={`portal-alert portal-alert--${variant} flex items-start gap-3 rounded-[3px] border p-4 shadow-sm ${variantClasses[variant]}`}
        >
            {icon && (
                <div
                    className={`portal-alert__icon portal-alert__icon--${variant} grid size-10 shrink-0 place-items-center rounded-full`}
                    aria-hidden="true"
                >
                    {icon}
                </div>
            )}
            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        {title && <h2 className="text-sm font-extrabold tracking-tight">{title}</h2>}
                        <div className={title ? 'mt-1 text-sm leading-6' : 'text-sm leading-6'}>{children}</div>
                    </div>
                    {action && <div className="shrink-0">{action}</div>}
                </div>
            </div>
        </section>
    );
}
