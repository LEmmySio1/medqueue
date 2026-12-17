import { actionButtonClass } from './actionButtonClass';
import type { ReactNode } from 'react';
import Modal from './Modal';

/** Renders a confirmation dialog without relying on browser confirmation prompts. @example <ConfirmDialog isOpen title="Remove member" description="This cannot be undone." onConfirm={remove} onCancel={close} /> */
export function ConfirmDialog({
    isOpen,
    title,
    description,
    confirmLabel = 'Remove',
    tone = 'danger',
    icon = '!',
    children,
    confirmDisabled = false,
    onConfirm,
    onCancel,
}: {
    /**
     * Represents is Open.
     * @type {boolean}
     * @example
     * isOpen: undefined
     */

    isOpen: boolean;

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
     * Represents confirm Label.
     * @type {string | undefined}
     * @example
     * confirmLabel: undefined
     */

    confirmLabel?: string;

    /**
     * Represents tone.
     * @type {"success" | "danger" | "warning" | undefined}
     * @example
     * tone: undefined
     */

    tone?: 'success' | 'danger' | 'warning';

    /**
     * Represents icon.
     * @type {string | undefined}
     * @example
     * icon: undefined
     */

    icon?: string;

    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */

    children?: ReactNode;

    /**
     * Represents confirm Disabled.
     * @type {boolean | undefined}
     * @example
     * confirmDisabled: undefined
     */

    confirmDisabled?: boolean;

    /**
     * Represents on Confirm.
     * @type {() => void}
     * @example
     * onConfirm: undefined
     */

    onConfirm: () => void;

    /**
     * Represents on Cancel.
     * @type {() => void}
     * @example
     * onCancel: undefined
     */

    onCancel: () => void;
}) {
    if (!isOpen) return null;

    const confirmClass = `${actionButtonClass(tone)} confirmation-dialog__confirm confirmation-dialog__confirm--${tone}`;

    /**
     * Stores icon Class for the current UI state or rendering flow.
     * @type {"grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-100 text-lg font-black text-emerald-700" | "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-100 text-lg font-black text-amber-700" | "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-100 text-lg font-black text-red-700"}
     * @example
     * const iconClass = value;
     */

    const iconClass =
        tone === 'success'
            ? 'confirmation-dialog__icon confirmation-dialog__icon--success grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-100 text-lg font-black text-emerald-700'
            : tone === 'warning'
              ? 'confirmation-dialog__icon confirmation-dialog__icon--warning grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-100 text-lg font-black text-amber-700'
              : 'confirmation-dialog__icon confirmation-dialog__icon--danger grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-100 text-lg font-black text-red-700';
    return (
        <Modal
            title={title}
            onClose={onCancel}
            role="alertdialog"
            size="small"
            closeLabel="Cancel"
            headerPrefix={
                <span className={iconClass} aria-hidden="true">
                    {icon}
                </span>
            }
            footerActions={
                <button type="button" disabled={confirmDisabled} onClick={onConfirm} className={confirmClass}>
                    {confirmLabel}
                </button>
            }
        >
            <div className="border-l-2 border-slate-300 pl-3">
                <p className="text-pretty text-sm leading-6 text-slate-600">{description}</p>
            </div>
            {children}
        </Modal>
    );
}
