import { type ReactNode } from 'react';

type FormLabelTextProps = {
    children: ReactNode;
    required?: boolean;
    optional?: boolean;
};

/** Keeps field status metadata adjacent to its visible label in portal forms. */
export function FormLabelText({ children, required = false, optional = false }: FormLabelTextProps) {
    return (
        <span className="form-label-text text-sm font-bold text-slate-800">
            {children}
            {required && (
                <span className="ml-1 text-red-700" aria-hidden="true">
                    *
                </span>
            )}
            {optional && <span className="ml-1 font-normal text-slate-500">(optional)</span>}
        </span>
    );
}
