import { useState, type InputHTMLAttributes } from 'react';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { FormLabelText } from './FormLabelText';

/**
 * Defines the password Field Props type.
 * @example
 * const value: PasswordFieldProps = undefined as PasswordFieldProps;
 */

type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */

    label: string;
};

/**
 * Accessible password input with a compact, consistently positioned visibility control.
 *
 * @example <PasswordField label="Password" name="password" required />
 */
export default function PasswordField({ label, className = '', id, disabled, ...inputProps }: PasswordFieldProps) {
    /**
     * Stores [visible, set Visible] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [visible, setVisible] = value;
     */

    const [visible, setVisible] = useState(false);

    /**
     * Stores input Id for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const inputId = value;
     */

    const inputId = id ?? inputProps.name;

    return (
        <label className="block text-sm font-bold" htmlFor={inputId}>
            <FormLabelText required={Boolean(inputProps.required)}>{label}</FormLabelText>
            <span className="relative mt-1.5 block">
                <input
                    {...inputProps}
                    disabled={disabled}
                    id={inputId}
                    type={visible ? 'text' : 'password'}
                    className={`w-full rounded border border-slate-300 py-2.5 pl-3 pr-11 outline-teal-600 ${className}`.trim()}
                />
                <button
                    type="button"
                    disabled={disabled}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    aria-pressed={visible}
                    onClick={() => setVisible((value) => !value)}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r text-slate-500 transition hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-teal-600"
                >
                    {visible ? (
                        <IconEyeOff aria-hidden="true" className="h-5 w-5" />
                    ) : (
                        <IconEye aria-hidden="true" className="h-5 w-5" />
                    )}
                </button>
            </span>
        </label>
    );
}
