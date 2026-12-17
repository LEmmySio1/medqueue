/**
 * Shared account security and idle-session settings for authenticated workspaces.
 *
 * @example <AccountSettings />
 */
import { useEffect, useRef, useState } from 'react';
import { IconCheck, IconClock, IconLock, IconSun } from '@tabler/icons-react';
import {
    applyPortalTheme,
    fetchAvatar,
    loadPortalTheme,
    request,
    session,
    sessionLifetimeMinutes,
    signOut,
    type PortalTheme,
} from '../../api.ts';
import AvatarUpload from './AvatarUpload.tsx';
import PasswordField from './PasswordField.tsx';
import SearchableDropdown from './SearchableDropdown.tsx';
import { Notice } from './index';
import { refreshApplicationFiles } from '../../offline/serviceWorker.ts';
import { usePortalVisuals } from './usePortalVisuals.ts';

/**
 * Renders the account Settings interface.
 * @returns () => import("react").JSX.Element, the rendered React element.
 * @example
 * <AccountSettings />
 */

export default function AccountSettings() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api.ts").Session}
     * @example
     * const current = value;
     */

    const current = session()!;
    const { visuals, operational } = usePortalVisuals();

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [notice Tone, set Notice Tone] for the current UI state or rendering flow.
     * @type {["success" | "danger", import("react").Dispatch<import("react").SetStateAction<"success" | "danger">>]}
     * @example
     * const [noticeTone, setNoticeTone] = value;
     */

    const [noticeTone, setNoticeTone] = useState<'success' | 'danger'>('success');

    /**
     * Stores [saving Password, set Saving Password] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [savingPassword, setSavingPassword] = value;
     */

    const [savingPassword, setSavingPassword] = useState(false);
    const [newPassword, setNewPassword] = useState('');

    /**
     * Stores [avatar Url, set Avatar Url] for the current UI state or rendering flow.
     * @type {[string | undefined, import("react").Dispatch<import("react").SetStateAction<string | undefined>>]}
     * @example
     * const [avatarUrl, setAvatarUrl] = value;
     */

    const [avatarUrl, setAvatarUrl] = useState<string>();

    const [refreshingFiles, setRefreshingFiles] = useState(false);
    const [theme, setTheme] = useState<PortalTheme>('light');
    const [savingTheme, setSavingTheme] = useState(false);
    const themeSelectionVersion = useRef(0);
    const passwordChecks = [
        { label: '8+ characters', met: newPassword.length >= 8 },
        { label: 'Uppercase', met: /[A-Z]/.test(newPassword) },
        { label: 'Lowercase', met: /[a-z]/.test(newPassword) },
        { label: 'Number', met: /\d/.test(newPassword) },
        { label: 'Symbol', met: /[^A-Za-z0-9]/.test(newPassword) },
    ];
    const passwordScore = passwordChecks.filter((check) => check.met).length;
    const passwordStrength =
        passwordScore === 5 ? 'Strong' : passwordScore >= 3 ? 'Good' : newPassword ? 'Weak' : 'Not set';

    /**
     * Stores [idle Minutes, set Idle Minutes] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [idleMinutes, setIdleMinutes] = value;
     */

    const [idleMinutes, setIdleMinutes] = useState(() =>
        Number(localStorage.getItem('medqueue_idle_minutes') ?? sessionLifetimeMinutes()),
    );

    /**
     * Performs the save Idle operation.
     * @returns () => void, the result of the operation.
     * @example
     * saveIdle()
     */

    const saveIdle = () => {
        localStorage.setItem('medqueue_idle_minutes', String(idleMinutes));
        setNotice('Idle timeout saved.');
        setNoticeTone('success');
    };
    useEffect(() => {
        let timer: number;

        /**
         * Performs the reset operation.
         * @returns () => void, the result of the operation.
         * @example
         * reset()
         */

        const reset = () => {
            window.clearTimeout(timer);
            if (idleMinutes > 0) timer = window.setTimeout(() => void signOut(), idleMinutes * 60 * 1000);
        };
        ['mousemove', 'keydown', 'click', 'scroll'].forEach((event) => window.addEventListener(event, reset));
        reset();
        return () => {
            window.clearTimeout(timer);
            ['mousemove', 'keydown', 'click', 'scroll'].forEach((event) => window.removeEventListener(event, reset));
        };
    }, [idleMinutes]);
    useEffect(() => {
        let active = true;
        let objectUrl: string | undefined;

        /**
         * Stores endpoint for the current UI state or rendering flow.
         * @type {"/admin/profile/mine" | "/profile/mine"}
         * @example
         * const endpoint = value;
         */

        const endpoint = current.role.toLowerCase() === 'patient' ? '/profile/mine' : '/admin/profile/mine';
        void request<{
            /**
             * Represents data.
             * @type {{ avatarUrl?: string; }}
             * @example
             * data: undefined
             */
            data: {
                /**
                 * Represents avatar Url.
                 * @type {string | undefined}
                 * @example
                 * avatarUrl: undefined
                 */
                avatarUrl?: string;
            };
        }>(endpoint, { token: current.token })
            .then(({ data }) => data.avatarUrl && fetchAvatar(data.avatarUrl, current.token, 128))
            .then((url) => {
                if (active && url) {
                    objectUrl = url;
                    setAvatarUrl(url);
                } else if (url) URL.revokeObjectURL(url);
            })
            .catch(() => undefined);
        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [current.role, current.token]);
    useEffect(() => {
        const requestVersion = themeSelectionVersion.current;
        void loadPortalTheme(current.token)
            .then((loadedTheme) => {
                if (themeSelectionVersion.current === requestVersion) setTheme(loadedTheme);
            })
            .catch(() => undefined);
    }, [current.token]);

    const saveTheme = async (nextTheme: PortalTheme) => {
        if (savingTheme || nextTheme === theme) return;
        themeSelectionVersion.current += 1;
        const previousTheme = theme;
        setTheme(nextTheme);
        applyPortalTheme(nextTheme);
        setSavingTheme(true);
        try {
            await request('/account/theme', { method: 'PUT', token: current.token, body: { theme: nextTheme } });
            setNotice(`${nextTheme === 'dark' ? 'Dark' : 'Light'} theme saved.`);
            setNoticeTone('success');
        } catch (error) {
            setTheme(previousTheme);
            applyPortalTheme(previousTheme);
            setNotice(error instanceof Error ? error.message : 'Unable to save your theme.');
            setNoticeTone('danger');
        } finally {
            setSavingTheme(false);
        }
    };

    /**
     * Performs the change Password operation.
     * @param event - import("react").FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: React.FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * changePassword()
     */

    const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (savingPassword) return;

        /**
         * Stores form for the current UI state or rendering flow.
         * @type {EventTarget & HTMLFormElement}
         * @example
         * const form = value;
         */

        const form = event.currentTarget;

        /**
         * Stores data for the current UI state or rendering flow.
         * @type {{ [k: string]: FormDataEntryValue; }}
         * @example
         * const data = value;
         */

        const data = Object.fromEntries(new FormData(form));
        if (!data.currentPassword || !data.newPassword || !data.confirmPassword) {
            setNotice('Complete all password fields to continue.');
            setNoticeTone('danger');
            return;
        }
        if (String(data.newPassword).length < 8) {
            setNotice('Your new password must have at least 8 characters.');
            setNoticeTone('danger');
            return;
        }
        if (data.newPassword !== data.confirmPassword) {
            setNotice('New password and confirmation must match.');
            setNoticeTone('danger');
            return;
        }
        try {
            setSavingPassword(true);

            /**
             * Stores result for the current UI state or rendering flow.
             * @type {{ message: string; }}
             * @example
             * const result = value;
             */

            const result = await request<{
                /**
                 * Represents message.
                 * @type {string}
                 * @example
                 * message: undefined
                 */
                message: string;
            }>('/auth/change-password', {
                method: 'POST',
                token: current.token,
                body: data,
            });
            setNotice(result.message);
            setNoticeTone('success');
            form.reset();
            setNewPassword('');
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable to change password.');
            setNoticeTone('danger');
        } finally {
            setSavingPassword(false);
        }
    };
    return (
        <div className="w-full space-y-6 lg:space-y-8">
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Account</p>
                    <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Account Settings</h1>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                        Manage your sign-in security and choose how long this device stays active when unattended.
                    </p>
                </div>
            </section>
            {notice && (
                <Notice tone={noticeTone} onClose={() => setNotice('')}>
                    {notice}
                </Notice>
            )}
            <div className="grid items-start gap-5 md:grid-cols-2 xl:gap-6">
                <div className="flex w-full flex-col gap-5">
                    <AvatarUpload
                        token={current.token}
                        currentUrl={avatarUrl}
                        onComplete={(_storedUrl, previewUrl) => {
                            setAvatarUrl((previous) => {
                                if (previous) URL.revokeObjectURL(previous);
                                return previewUrl;
                            });
                            window.dispatchEvent(new Event('medqueue:avatar-updated'));
                            setNotice('Profile photo updated.');
                            setNoticeTone('success');
                        }}
                        onError={(message) => {
                            setNotice(message);
                            setNoticeTone('danger');
                        }}
                    />
                    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <h2 className="text-lg font-extrabold text-ink">Application files</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                            Use this support action only if the interface fails to update. It removes MedQueue
                            application files from this browser and reloads; your login and session storage are not
                            cleared.
                        </p>
                        <button
                            type="button"
                            disabled={refreshingFiles}
                            onClick={() => {
                                setRefreshingFiles(true);
                                void refreshApplicationFiles();
                            }}
                            className="mt-4 rounded-lg border border-slate-700 bg-slate-700 px-4 py-2.5 text-sm font-bold text-white hover:border-slate-800 hover:bg-slate-800"
                        >
                            {refreshingFiles ? 'Refreshing application files…' : 'Refresh application files'}
                        </button>
                    </section>
                    {(!operational || visuals.themeSwitchingEnabled) && (
                        <section className="portal-appearance overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                            <div className="flex items-start gap-4">
                                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint text-teal-800 shadow-sm ring-1 ring-inset ring-teal-100">
                                    <IconSun aria-hidden="true" className="size-5" />
                                </div>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg font-extrabold text-ink">Portal appearance</h2>
                                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[.12em] text-teal-800">
                                            Saved to your account
                                        </span>
                                    </div>
                                    <p className="mt-1 text-sm leading-6 text-slate-600">
                                        Choose the color mode used across your portal.
                                    </p>
                                </div>
                            </div>
                            <div className="mt-6 grid grid-cols-2 gap-3" role="group" aria-label="Portal theme">
                                {(['light', 'dark'] as const).map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        aria-pressed={theme === option}
                                        disabled={savingTheme}
                                        onClick={() => void saveTheme(option)}
                                        className={`portal-theme-option rounded-xl border p-3 text-left transition duration-200 ${theme === option ? 'border-clinical bg-mint shadow-sm ring-2 ring-teal-700/20' : 'border-slate-200 bg-white hover:-translate-y-px hover:border-teal-300 hover:bg-teal-50/40 hover:shadow-sm'}`}
                                    >
                                        <span
                                            className={`theme-preview theme-preview--${option} mb-3 flex h-10 items-center gap-1.5 rounded-lg border p-2`}
                                        >
                                            <span className="h-full w-1/4 rounded-sm bg-teal-500" />
                                            <span
                                                className={
                                                    option === 'light'
                                                        ? 'h-full flex-1 rounded-sm bg-slate-100'
                                                        : 'h-full flex-1 rounded-sm bg-slate-700'
                                                }
                                            />
                                            <span
                                                className={
                                                    option === 'light'
                                                        ? 'h-full w-1/5 rounded-sm bg-slate-300'
                                                        : 'h-full w-1/5 rounded-sm bg-slate-500'
                                                }
                                            />
                                        </span>
                                        <span className="flex items-center justify-between gap-2">
                                            <span className="block text-sm font-extrabold text-ink">
                                                {option === 'light' ? 'Light' : 'Dark'}
                                            </span>
                                            {theme === option && (
                                                <span
                                                    className="grid size-5 place-items-center rounded-full bg-clinical text-white"
                                                    aria-label="Selected"
                                                >
                                                    <IconCheck aria-hidden="true" className="size-3" stroke={2.5} />
                                                </span>
                                            )}
                                        </span>
                                        <span className="mt-1 block text-xs text-slate-500">
                                            {option === 'light'
                                                ? 'Bright clinical workspace'
                                                : 'Comfortable in low light'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
                <div className="w-full flex flex-col gap-5">
                    <section className="w-full rounded border border-slate-200 bg-white p-6 shadow-sm md:col-span-1 xl:col-span-2 sm:p-8">
                        <div className="flex items-start gap-4 border-b border-slate-100 pb-6">
                            <div className="grid size-11 shrink-0 place-items-center rounded border border-teal-100 bg-mint text-teal-800">
                                <IconLock aria-hidden="true" className="size-5" />
                            </div>
                            <div>
                                <h2 className="text-balance text-xl font-extrabold text-ink">Password & Security</h2>
                                <p className="mt-1 text-pretty text-sm leading-6 text-slate-600">
                                    Use a unique password with at least eight characters to protect your care account.
                                </p>
                            </div>
                        </div>
                        <form noValidate onSubmit={changePassword} className="mt-6 grid gap-4">
                            <PasswordField
                                label="Current Password"
                                disabled={savingPassword}
                                name="currentPassword"
                                required
                                minLength={8}
                                autoComplete="current-password"
                            />
                            <PasswordField
                                label="New Password"
                                disabled={savingPassword}
                                name="newPassword"
                                required
                                minLength={8}
                                autoComplete="new-password"
                                value={newPassword}
                                onChange={(event) => setNewPassword(event.target.value)}
                            />
                            <div
                                id="password-strength"
                                className="rounded border border-slate-200 bg-slate-50 p-3"
                                aria-live="polite"
                            >
                                <div className="flex items-center justify-between gap-3 text-xs">
                                    <span className="font-bold text-slate-700">Password strength</span>
                                    <span
                                        className={`font-bold ${passwordScore >= 5 ? 'text-emerald-700' : passwordScore >= 3 ? 'text-teal-800' : 'text-amber-700'}`}
                                    >
                                        {passwordStrength}
                                    </span>
                                </div>
                                <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden="true">
                                    {[1, 2, 3, 4, 5].map((level) => (
                                        <span
                                            key={level}
                                            className={`h-1.5 rounded ${level <= passwordScore ? (passwordScore === 5 ? 'bg-emerald-500' : passwordScore >= 3 ? 'bg-teal-600' : 'bg-amber-500') : 'bg-slate-200'}`}
                                        />
                                    ))}
                                </div>
                                <p className="mt-2 text-xs text-slate-600">
                                    {passwordChecks
                                        .filter((check) => !check.met)
                                        .map((check) => check.label)
                                        .join(' · ') || 'Meets all recommended checks.'}
                                </p>
                            </div>
                            <PasswordField
                                label="Confirm New Password"
                                disabled={savingPassword}
                                name="confirmPassword"
                                required
                                minLength={8}
                                autoComplete="new-password"
                            />
                            <div className="mt-2 flex justify-end border-t border-slate-100 pt-5">
                                <button
                                    disabled={savingPassword}
                                    className="w-full rounded bg-clinical px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 sm:w-auto disabled:cursor-wait"
                                >
                                    {savingPassword ? 'Saving…' : 'Change Password'}
                                </button>
                            </div>
                        </form>
                    </section>
                    <section className="w-full rounded border border-slate-200 bg-white p-6 shadow-sm md:row-start-2 xl:col-start-2 xl:row-start-auto">
                        <div className="flex items-start gap-4 border-b border-slate-100 pb-6">
                            <div className="grid size-11 shrink-0 place-items-center rounded border border-sky-100 bg-sky-50 text-sky-800">
                                <IconClock aria-hidden="true" className="size-5" />
                            </div>
                            <div>
                                <h2 className="text-balance text-xl font-extrabold text-ink">Idle Timeout</h2>
                                <p className="mt-1 text-pretty text-sm leading-6 text-slate-600">
                                    Sign out automatically after inactivity. Choose a shorter timeout on a shared
                                    device.
                                </p>
                            </div>
                        </div>
                        <div className="mt-6">
                            <p className="text-sm font-bold">Timeout Duration</p>
                            <div className="mt-1.5">
                                <SearchableDropdown
                                    value={String(idleMinutes)}
                                    onChange={(value) => setIdleMinutes(Number(value))}
                                    placeholder="Choose timeout"
                                    searchPlaceholder="Search timeouts"
                                    ariaLabel="Timeout Duration"
                                    options={[0, 5, 15, 30, 60, 120].map((minutes) => ({
                                        value: String(minutes),
                                        label: minutes === 0 ? 'No automatic sign-out' : `${minutes} Minutes`,
                                        description:
                                            minutes === 0
                                                ? 'Keep this browser signed in until you sign out or the refresh session expires'
                                                : minutes === 30
                                                  ? 'Recommended balance of security and convenience'
                                                  : 'Automatic sign-out after inactivity',
                                        selectedDescription: '',
                                    }))}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={saveIdle}
                                className="mt-5 w-full rounded bg-clinical px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
                            >
                                Save Timeout
                            </button>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
