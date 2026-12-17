import { actionButtonClass } from '../../shared/components/actionButtonClass';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { IconCheck } from '@tabler/icons-react';
import { NavLink } from 'react-router-dom';
import { ApiRequestError, consumeReturnPath, signIn } from '../../api';
import { isUnassignedFacilityUser, portalReturnPath } from './portal';
import PasswordField from '../../shared/components/PasswordField';
import { FormLabelText } from '../../shared/components/FormLabelText';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

/** Renders the public sign-in form. @example <Login /> */
export default function Login() {
    /**
     * Stores [error, set Error] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState('');

    const [isSubmitting, setIsSubmitting] = useState(false);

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
         * @type {FormData}
         * @example
         * const data = value;
         */

        const data = new FormData(e.currentTarget);

        /**
         * Stores email for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const email = value;
         */

        const email = String(data.get('email') ?? '').trim();

        /**
         * Stores password for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const password = value;
         */

        const password = String(data.get('password') ?? '');
        if (!email || !password) {
            setError('Enter your email address and password to continue.');
            return;
        }
        setError('');
        setIsSubmitting(true);
        try {
            /**
             * Stores user for the current UI state or rendering flow.
             * @type {import('../../api').Session}
             * @example
             * const user = value;
             */

            const user = await signIn(email, password, data.get('remember') === 'true');

            /**
             * Stores role for the current UI state or rendering flow.
             * @type {string}
             * @example
             * const role = value;
             */

            const role = user.role.toLowerCase();
            const returnPath = consumeReturnPath();
            if (isUnassignedFacilityUser(user)) window.location.assign('/admin/pending-account-setup');
            else {
                const destination = portalReturnPath(role, returnPath);
                if (destination === '/') setError('This account does not have an available dashboard role.');
                else window.location.assign(destination);
            }
        } catch (cause) {
            if (cause instanceof ApiRequestError && cause.status === 429) {
                const wait = cause.retryAfterSeconds;
                setError(
                    wait
                        ? `Too many sign-in attempts. Try again in ${wait >= 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.`
                        : 'Too many sign-in attempts. Please wait a few minutes and try again.',
                );
            } else setError(cause instanceof Error ? cause.message : 'Unable to sign in.');
        } finally {
            setIsSubmitting(false);
        }
    };
    return (
        <PublicPortalLayout>
            <main className="mx-auto grid w-full max-w-7xl flex-1 gap-10 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-[.9fr_1.1fr] lg:gap-16 lg:px-12 lg:py-20">
                <section className="self-start rounded-[1.5rem] border border-teal-950/10 bg-[linear-gradient(135deg,#f4fffc,#e1f5f0)] p-7 lg:sticky lg:top-24 lg:p-9">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Your Care Workspace</p>
                    <h1 className="mt-4 max-w-md text-balance text-4xl font-extrabold leading-tight text-teal-950 sm:text-5xl">
                        Pick up care planning where you left off.
                    </h1>
                    <p className="mt-5 max-w-md text-pretty text-base leading-7 text-slate-600 sm:text-lg">
                        Sign in to view the next steps that are available to you, whether you are managing your care or
                        coordinating it with your team.
                    </p>
                    <div className="mt-8 grid max-w-md gap-3 border-y border-teal-900/10 py-6 text-sm text-slate-700">
                        {[
                            'Access only the workspace authorized for your account.',
                            'Keep appointments, referrals, and care decisions connected.',
                            'Return to the public portal whenever you need to find care.',
                        ].map((benefit) => (
                            <p key={benefit} className="flex items-start gap-3 leading-6">
                                <span
                                    className="mt-1 grid size-4 shrink-0 place-items-center rounded-full bg-teal-700 text-white"
                                    aria-hidden="true"
                                >
                                    <IconCheck className="size-2.5" stroke={2.5} />
                                </span>
                                {benefit}
                            </p>
                        ))}
                    </div>
                    <p className="mt-6 text-sm text-slate-600">
                        Need to explore care options first?{' '}
                        <NavLink
                            to="/find-care"
                            className="font-bold text-teal-700 underline underline-offset-4 hover:text-teal-900"
                        >
                            Find care
                        </NavLink>
                    </p>
                </section>
                <section className="self-start rounded-[1.5rem] border border-slate-200 bg-white p-7 shadow-[0_1.5rem_3rem_rgba(15,118,110,.08)] sm:p-9">
                    <form noValidate onSubmit={submit} className="w-full max-w-xl">
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Welcome back</p>
                        <h2 className="mt-2 text-balance text-2xl font-extrabold text-teal-950 sm:text-3xl">
                            Sign in to MedQueue Flow
                        </h2>
                        <p className="mt-3 max-w-lg text-pretty text-sm leading-6 text-slate-600">
                            Use your authorized account to continue in your patient, facility, or root workspace.
                        </p>
                        {error && (
                            <p
                                role="alert"
                                className="mt-6 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                            >
                                {error}
                            </p>
                        )}
                        <div className="mt-8 grid gap-5">
                            <label className="text-sm font-bold">
                                <FormLabelText required>Email address</FormLabelText>
                                <input
                                    required
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    onChange={() => setError('')}
                                    className="mt-1.5 w-full"
                                    placeholder="you@facility.org"
                                />
                            </label>
                            <PasswordField
                                label="Password"
                                name="password"
                                required
                                autoComplete="current-password"
                                onChange={() => setError('')}
                            />
                            <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
                                <input name="remember" type="checkbox" value="true" className="mt-0.5 size-4" />
                                <span className="block font-bold text-ink normal-case">Remember me on this device</span>
                            </label>
                        </div>
                        <button type="submit" disabled={isSubmitting} className={`${actionButtonClass()} mt-7 w-full`}>
                            {isSubmitting ? 'Signing in…' : 'Sign in'}
                        </button>
                        <p className="mt-5 text-sm text-slate-600">
                            New to MedQueue Flow?{' '}
                            <NavLink
                                to="/register"
                                className="font-bold text-teal-700 underline underline-offset-4 hover:text-teal-900"
                            >
                                Create your patient account
                            </NavLink>
                        </p>
                    </form>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
