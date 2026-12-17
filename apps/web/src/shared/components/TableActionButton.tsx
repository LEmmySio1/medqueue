import type { ButtonHTMLAttributes } from 'react';
import { actionButtonClass } from './actionButtonClass';

type TableActionVariant = 'secondary' | 'info' | 'primary' | 'success' | 'danger';

/** Renders a compact, semantic action for a table row. */
export function TableActionButton({
    variant = 'secondary',
    className = '',
    type = 'button',
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: TableActionVariant }) {
    return <button type={type} className={`${actionButtonClass(variant, 'compact')} ${className}`} {...props} />;
}
