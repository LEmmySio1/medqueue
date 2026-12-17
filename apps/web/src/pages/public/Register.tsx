import { actionButtonClass } from '../../shared/components/actionButtonClass';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { request } from '../../api';
import PasswordField from '../../shared/components/PasswordField';
import HumanVerification from '../../shared/components/HumanVerification';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

/** Registers a patient account. @example <Register /> */
export default function Register() {
    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [errors, set Errors] for the current UI state or rendering flow.
     * @type {[Record<string, string>, import("react").Dispatch<import("react").SetStateAction<Record<string, string>>>]}
     * @example
     * const [errors, setErrors] = value;
     */

    const [errors, setErrors] = useState<Record<string, string>>({});

    /**
     * Stores [password, set Password] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [password, setPassword] = value;
     */

    const [password, setPassword] = useState('');
    const [captcha, setCaptcha] = useState({ token: '', answer: '' });
    // Challenges are single-use: remount the widget after every submit to fetch a fresh one.
    const [captchaRound, setCaptchaRound] = useState(0);
    const [passwordRequirementsOpen, setPasswordRequirementsOpen] = useState(false);
    const passwordRequirementsRef = useRef<HTMLDivElement>(null);
    const passwordRequirementsTriggerRef = useRef<HTMLButtonElement>(null);

    /**
     * Stores [is Submitting, set Is Submitting] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [isSubmitting, setIsSubmitting] = value;
     */

    const [isSubmitting, setIsSubmitting] = useState(false);

    /**
     * Stores navigate for the current UI state or rendering flow.
     * @type {import("react-router-dom").NavigateFunction}
     * @example
     * const navigate = value;
     */

    const navigate = useNavigate();

    /**
     * Stores password Checks for the current UI state or rendering flow.
     * @type {{ label: string; met: boolean; }[]}
     * @example
     * const passwordChecks = value;
     */

    const passwordChecks = [
        { label: 'At least 8 characters', met: password.length >= 8 },
        { label: 'An uppercase letter', met: /[A-Z]/.test(password) },
        { label: 'A lowercase letter', met: /[a-z]/.test(password) },
        { label: 'A number', met: /\d/.test(password) },
        { label: 'A symbol', met: /[^A-Za-z0-9]/.test(password) },
    ];

    /**
     * Stores password Score for the current UI state or rendering flow.
     * @type {number}
     * @example
     * const passwordScore = value;
     */

    const passwordScore = passwordChecks.filter((check) => check.met).length;

    /**
     * Stores password Strength for the current UI state or rendering flow.
     * @type {{ label: string; color: string; text: string; }}
     * @example
     * const passwordStrength = value;
     */

    const passwordStrength =
        passwordScore === 5
            ? { label: 'Strong', color: 'bg-teal-600', text: 'text-teal-800' }
            : passwordScore >= 3
              ? { label: 'Fair', color: 'bg-amber-500', text: 'text-amber-800' }
              : password
                ? { label: 'Weak', color: 'bg-red-500', text: 'text-red-700' }
                : { label: 'Not Set', color: 'bg-slate-300', text: 'text-slate-500' };

    useEffect(() => {
        const closeWhenClickingAway = (event: PointerEvent) => {
            if (!passwordRequirementsRef.current?.contains(event.target as Node)) setPasswordRequirementsOpen(false);
        };
        document.addEventListener('pointerdown', closeWhenClickingAway);
        return () => document.removeEventListener('pointerdown', closeWhenClickingAway);
    }, []);

    useEffect(() => {
        if (!passwordRequirementsOpen) return;

        const closeWithEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            setPasswordRequirementsOpen(false);
            passwordRequirementsTriggerRef.current?.focus();
        };
        document.addEventListener('keydown', closeWithEscape);
        return () => document.removeEventListener('keydown', closeWithEscape);
    }, [passwordRequirementsOpen]);

    /**
     * Performs the submit operation.
     * @param e - FormEvent<HTMLFormElement>, used as input for e.
     * @returns (e: FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * submit()
     */

    const submit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        /**
         * Stores data for the current UI state or rendering flow.
         * @type {Record<string, string>}
         * @example
         * const data = value;
         */

        const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;

        /**
         * Stores next Errors for the current UI state or rendering flow.
         * @type {Record<string, string>}
         * @example
         * const nextErrors = value;
         */

        const nextErrors: Record<string, string> = {};

        /**
         * Stores required Fields for the current UI state or rendering flow.
         * @type {{ email: string; password: string; firstName: string; lastName: string; dateOfBirth: string; }}
         * @example
         * const requiredFields = value;
         */

        const requiredFields = {
            email: 'Email address',
            password: 'Password',
            confirmPassword: 'Confirm password',
            firstName: 'First name',
            lastName: 'Last name',
            dateOfBirth: 'Date of birth',
        };

        /**
         * Stores [name, label] for the current UI state or rendering flow.
         * @type {[string, string]}
         * @example
         * const [name, label] = value;
         */

        for (const [name, label] of Object.entries(requiredFields)) {
            if (!data[name]?.trim()) nextErrors[name] = `${label} is required.`;
        }
        if (data.email && !/^\S+@\S+\.\S+$/.test(data.email)) nextErrors.email = 'Enter a valid email address.';
        if (data.password && data.password.length < 8) nextErrors.password = 'Password must be at least 8 characters.';
        if (data.password !== data.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
        if (!data.agreement) nextErrors.agreement = 'You must accept the User Agreement and Privacy Policy.';
        if (!captcha.token || !captcha.answer) nextErrors.captcha = 'Complete the human verification to continue.';
        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            setNotice('Please correct the highlighted fields.');
            return;
        }

        setErrors({});
        setNotice('');
        setIsSubmitting(true);
        try {
            /**
             * Stores response for the current UI state or rendering flow.
             * @type {{ message: string; }}
             * @example
             * const response = value;
             */

            const response = await request<{
                /**
                 * Represents message.
                 * @type {string}
                 * @example
                 * message: undefined
                 */
                message: string;
            }>('/auth/register', {
                method: 'POST',
                body: { ...data, captchaToken: captcha.token, captchaAnswer: captcha.answer },
            });
            setNotice(`${response.message} Redirecting to sign in…`);
            setTimeout(() => navigate('/login'), 900);
        } catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Unable to register.');
        } finally {
            setCaptchaRound((round) => round + 1);
            setIsSubmitting(false);
        }
    };
    return (
        <PublicPortalLayout>
            <main className="mx-auto grid w-full max-w-7xl flex-1 gap-10 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-[.8fr_1.2fr] lg:gap-16 lg:px-12 lg:py-20">
                <section className="self-start rounded-[1.5rem] border border-teal-950/10 bg-[linear-gradient(135deg,#f4fffc,#e1f5f0)] p-7 lg:sticky lg:top-24 lg:p-9">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                        Care Account Registration
                    </p>
                    <h1 className="mt-4 max-w-md text-balance text-4xl font-extrabold leading-tight text-teal-950 sm:text-5xl">
                        Start your care journey with confidence.
                    </h1>
                    <p className="mt-5 max-w-md text-pretty text-base leading-7 text-slate-600 sm:text-lg">
                        Create your patient account to discover care options, manage appointments, and keep your next
                        step within reach.
                    </p>
                    <div className="mt-8 grid max-w-md gap-3 border-y border-teal-900/10 py-6 text-sm text-slate-700">
                        {[
                            'Find services and specialists across the network.',
                            'Request and manage your appointments in one place.',
                            'Your information stays within your authorized care experience.',
                        ].map((benefit) => (
                            <p key={benefit} className="flex items-start gap-3 leading-6">
                                <span
                                    className="mt-1 grid size-4 shrink-0 place-items-center rounded-full bg-teal-700 text-[10px] font-extrabold text-white"
                                    aria-hidden="true"
                                >
                                    ✓
                                </span>
                                {benefit}
                            </p>
                        ))}
                    </div>
                    <p className="mt-6 text-sm text-slate-600">
                        Already have an account?{' '}
                        <NavLink
                            to="/login"
                            className="font-bold text-teal-700 underline underline-offset-4 hover:text-teal-900"
                        >
                            Sign in instead
                        </NavLink>
                    </p>
                </section>
                <section className="self-start rounded-[1.5rem] border border-slate-200 bg-white p-7 shadow-[0_1.5rem_3rem_rgba(15,118,110,.08)] sm:p-9">
                    <form noValidate onSubmit={submit} className="w-full max-w-2xl">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                                    Your details
                                </p>
                                <h2 className="mt-2 text-balance text-2xl font-extrabold text-teal-950 sm:text-3xl">
                                    Create your patient account
                                </h2>
                            </div>
                        </div>
                        <p className="mt-3 max-w-xl text-pretty text-sm leading-6 text-slate-600">
                            Fields marked required are needed to create your account. You can complete the rest of your
                            profile after signing in.
                        </p>
                        {notice && (
                            <p
                                role="alert"
                                className={`mt-6 rounded border p-3 text-sm ${
                                    Object.keys(errors).length > 0 || !notice.includes('Redirecting')
                                        ? 'border border-red-200 bg-red-50 text-red-700'
                                        : 'bg-teal-50 text-teal-800'
                                }`}
                            >
                                {notice}
                            </p>
                        )}
                        <div className="mt-8 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                            <label className="text-sm font-bold sm:col-span-2">
                                Email address
                                <input
                                    required
                                    name="email"
                                    type="email"
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby={errors.email ? 'email-error' : undefined}
                                    onChange={() => setErrors((current) => ({ ...current, email: '' }))}
                                    className={`mt-1.5 w-full rounded border px-3 py-2.5 outline-teal-600 ${
                                        errors.email ? 'border-red-500' : 'border-slate-300'
                                    }`}
                                />
                                {errors.email && (
                                    <span id="email-error" className="mt-1 block text-xs font-medium text-red-700">
                                        {errors.email}
                                    </span>
                                )}
                            </label>
                            <div className="sm:col-span-2">
                                <PasswordField
                                    label="Password"
                                    required
                                    minLength={8}
                                    name="password"
                                    autoComplete="new-password"
                                    aria-invalid={Boolean(errors.password)}
                                    aria-describedby={[errors.password && 'password-error', 'password-strength']
                                        .filter(Boolean)
                                        .join(' ')}
                                    onChange={(event) => {
                                        setPassword(event.target.value);
                                        setErrors((current) => ({ ...current, password: '' }));
                                    }}
                                    className={errors.password ? 'border-red-500' : ''}
                                />
                                {errors.password && (
                                    <span id="password-error" className="mt-1 block text-xs font-medium text-red-700">
                                        {errors.password}
                                    </span>
                                )}
                                <div id="password-strength" className="mt-3">
                                    <div className="flex items-center justify-between text-xs">
                                        <span
                                            ref={passwordRequirementsRef}
                                            className="relative flex items-center gap-1.5"
                                        >
                                            <span className="font-bold text-slate-600">Password Strength</span>
                                            <button
                                                ref={passwordRequirementsTriggerRef}
                                                type="button"
                                                aria-label={
                                                    passwordRequirementsOpen
                                                        ? 'Hide password requirements'
                                                        : 'Show password requirements'
                                                }
                                                aria-expanded={passwordRequirementsOpen}
                                                aria-controls={
                                                    passwordRequirementsOpen
                                                        ? 'password-requirements-popover'
                                                        : undefined
                                                }
                                                onClick={() => setPasswordRequirementsOpen((open) => !open)}
                                                className="grid size-4 place-items-center rounded-full border border-teal-200 bg-teal-50 text-[11px] font-extrabold leading-none text-teal-700 transition hover:border-teal-700 hover:bg-teal-100 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                            >
                                                ?
                                            </button>
                                            {passwordRequirementsOpen && (
                                                <div
                                                    id="password-requirements-popover"
                                                    className="absolute left-0 top-full z-20 mt-2 w-64 rounded border border-slate-200 bg-white p-3 text-left shadow-[0_12px_28px_rgba(15,23,42,.16)]"
                                                >
                                                    <p className="text-xs font-bold text-slate-800">
                                                        Use all five requirements:
                                                    </p>
                                                    <ul className="mt-2 grid gap-1 text-xs font-normal text-slate-600">
                                                        {passwordChecks.map((check) => (
                                                            <li
                                                                key={check.label}
                                                                className={check.met ? 'text-teal-800' : undefined}
                                                            >
                                                                <span aria-hidden="true">{check.met ? '✓' : '○'} </span>
                                                                {check.label}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </span>
                                        <span className={`font-bold ${passwordStrength.text}`} aria-live="polite">
                                            {passwordStrength.label}
                                        </span>
                                    </div>
                                    <div className="mt-1.5 flex gap-1" aria-hidden="true">
                                        {[1, 2, 3, 4, 5].map((level) => (
                                            <span
                                                key={level}
                                                className={`h-1.5 flex-1 rounded ${
                                                    level <= passwordScore ? passwordStrength.color : 'bg-slate-200'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="sm:col-span-2">
                                <PasswordField
                                    label="Confirm password"
                                    required
                                    minLength={8}
                                    name="confirmPassword"
                                    autoComplete="new-password"
                                    aria-invalid={Boolean(errors.confirmPassword)}
                                    aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
                                    onChange={() => setErrors((current) => ({ ...current, confirmPassword: '' }))}
                                    className={errors.confirmPassword ? 'border-red-500' : ''}
                                />
                                {errors.confirmPassword && (
                                    <span
                                        id="confirm-password-error"
                                        className="mt-1 block text-xs font-medium text-red-700"
                                    >
                                        {errors.confirmPassword}
                                    </span>
                                )}
                            </div>
                            {[
                                ['firstName', 'First name', 'text'],
                                ['lastName', 'Last name', 'text'],
                                ['dateOfBirth', 'Date of birth', 'date'],
                            ].map(([name, label, type]) => (
                                <label key={name} className="text-sm font-bold">
                                    {label}
                                    <input
                                        required
                                        name={name}
                                        type={type}
                                        aria-invalid={Boolean(errors[name])}
                                        aria-describedby={errors[name] ? `${name}-error` : undefined}
                                        onChange={() => setErrors((current) => ({ ...current, [name]: '' }))}
                                        className={`mt-1.5 w-full rounded border px-3 py-2.5 outline-teal-600 ${
                                            errors[name] ? 'border-red-500' : 'border-slate-300'
                                        }`}
                                    />
                                    {errors[name] && (
                                        <span
                                            id={`${name}-error`}
                                            className="mt-1 block text-xs font-medium text-red-700"
                                        >
                                            {errors[name]}
                                        </span>
                                    )}
                                </label>
                            ))}
                            <div>
                                <HumanVerification
                                    key={captchaRound}
                                    onChange={(value) => {
                                        setCaptcha(value);
                                        setErrors((current) => ({ ...current, captcha: '' }));
                                    }}
                                />
                                {errors.captcha && (
                                    <p className="mt-1 text-xs font-medium text-red-700">{errors.captcha}</p>
                                )}
                            </div>
                        </div>
                        <div className="mt-6 space-y-4">
                            <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                                <input
                                    required
                                    name="agreement"
                                    type="checkbox"
                                    aria-invalid={Boolean(errors.agreement)}
                                    aria-describedby={errors.agreement ? 'agreement-error' : undefined}
                                    onChange={() => setErrors((current) => ({ ...current, agreement: '' }))}
                                    className="mt-1 size-4 rounded border-slate-400 text-teal-700 focus:ring-teal-600"
                                />
                                <span>
                                    I agree to the{' '}
                                    <NavLink
                                        to="/agreement"
                                        className="font-bold text-teal-700 underline underline-offset-2"
                                    >
                                        User Agreement
                                    </NavLink>{' '}
                                    and{' '}
                                    <NavLink
                                        to="/privacy"
                                        className="font-bold text-teal-700 underline underline-offset-2"
                                    >
                                        Privacy Policy
                                    </NavLink>
                                    .
                                </span>
                            </label>
                            {errors.agreement && (
                                <p id="agreement-error" className="text-xs font-medium text-red-700">
                                    {errors.agreement}
                                </p>
                            )}
                        </div>
                        <button disabled={isSubmitting} className={`${actionButtonClass()} mt-8 w-full`}>
                            {isSubmitting ? 'Creating care account…' : 'Create Care Account'}
                        </button>
                        <p className="mt-4 text-center text-xs leading-5 text-slate-500">
                            By creating an account, you confirm the information provided is yours and accurate.
                        </p>
                    </form>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
