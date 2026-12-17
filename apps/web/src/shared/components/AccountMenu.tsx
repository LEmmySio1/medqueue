import { useEffect, useId, useRef, useState } from 'react';
import { IconLogout } from '@tabler/icons-react';
import { NavLink } from 'react-router-dom';
import NavigationIcon from './NavigationIcon.tsx';

/** Shared avatar menu used by administrator-side and patient-side shells. */

export type AccountMenuUser = {
    /**
     * Represents token.
     * @type {string}
     * @example
     * token: undefined
     */

    token: string;

    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */

    name: string;

    /**
     * Represents email.
     * @type {string}
     * @example
     * email: undefined
     */

    email: string;

    /**
     * Represents role.
     * @type {string}
     * @example
     * role: undefined
     */

    role: string;
};

/**
 * Defines the account Menu Props type.
 * @example
 * const value: AccountMenuProps = undefined as AccountMenuProps;
 */

type AccountMenuProps = {
    /**
     * Represents user.
     * @type {AccountMenuUser}
     * @example
     * user: undefined
     */

    user: AccountMenuUser;

    /** Route to the signed-in user's profile. */
    profilePath: string;

    /**
     * Represents account Path.
     * @type {string}
     * @example
     * accountPath: undefined
     */

    accountPath: string;

    /**
     * Represents logging Out.
     * @type {boolean}
     * @example
     * loggingOut: undefined
     */

    loggingOut: boolean;

    /**
     * Represents on Logout.
     * @type {() => void | Promise<void>}
     * @example
     * onLogout: undefined
     */

    onLogout: () => void | Promise<void>;
};

/** Shared account avatar and dropdown used by patient and administrator layouts. */
export default function AccountMenu({ user, profilePath, accountPath, loggingOut, onLogout }: AccountMenuProps) {
    /**
     * Stores [open, set Open] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [open, setOpen] = value;
     */

    const [open, setOpen] = useState(false);

    /**
     * Stores menu Ref for the current UI state or rendering flow.
     * @type {import("react").RefObject<HTMLDivElement | null>}
     * @example
     * const menuRef = value;
     */

    const menuRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const firstActionRef = useRef<HTMLAnchorElement>(null);
    const lastActionRef = useRef<HTMLButtonElement>(null);
    const menuId = useId();

    useEffect(() => {
        /**
         * Performs the close When Clicking Away operation.
         * @param event - PointerEvent, used as input for event.
         * @returns (event: PointerEvent) => void, the result of the operation.
         * @example
         * closeWhenClickingAway()
         */

        const closeWhenClickingAway = (event: PointerEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', closeWhenClickingAway);
        return () => document.removeEventListener('pointerdown', closeWhenClickingAway);
    }, []);

    useEffect(() => {
        if (!open) return;

        const closeWithEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            setOpen(false);
            triggerRef.current?.focus();
        };

        document.addEventListener('keydown', closeWithEscape);
        return () => document.removeEventListener('keydown', closeWithEscape);
    }, [open]);

    const openAndFocusAction = (target: 'first' | 'last') => {
        setOpen(true);
        window.requestAnimationFrame(() => {
            (target === 'first' ? firstActionRef : lastActionRef).current?.focus();
        });
    };

    return (
        <div ref={menuRef} className="account-menu relative">
            <button
                type="button"
                aria-label="Account Menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                ref={triggerRef}
                onClick={(event) => {
                    event.stopPropagation();
                    setOpen((value) => !value);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        openAndFocusAction('first');
                    }
                    if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        openAndFocusAction('last');
                    }
                }}
                className="account-menu-trigger grid h-9 w-9 min-h-9 place-items-center rounded-full border border-[#9ed5ce] bg-[#d9f3ee] p-0 text-center leading-none text-clinical shadow-[0_2px_6px_rgba(15,118,110,.12)] transition hover:-translate-y-px hover:border-clinical hover:bg-[#bfe8e0] hover:shadow-[0_4px_12px_rgba(15,118,110,.2)] aria-expanded:border-clinical aria-expanded:bg-[#bfe8e0]"
            >
                {user.name.slice(0, 1)}
            </button>
            {open && (
                <div
                    id={menuId}
                    onClick={(event) => event.stopPropagation()}
                    className="account-menu-panel absolute right-0 top-11 z-30 w-64 overflow-hidden rounded border border-[#d8e7e5] bg-white shadow-[0_16px_36px_rgba(23,52,58,.16)]"
                >
                    <div className="m-0 flex items-center gap-2.5 border-b border-[#e2eeee] bg-gradient-to-br from-[#f1fbf9] to-white p-4">
                        <span className="account-menu-avatar grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#d9f3ee] text-xs font-black text-clinical">
                            {user.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-base font-extrabold text-slate-800">{user.name}</p>
                            <p className="mt-0.5 truncate text-sm text-slate-500">{user.email}</p>
                            <span className="account-menu-role mt-2 inline-flex rounded-full bg-[#d9f3ee] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[.08em] text-clinical">
                                {user.role}
                            </span>
                        </div>
                    </div>
                    <div className="p-2">
                        <NavLink
                            to={profilePath}
                            ref={firstActionRef}
                            onClick={() => setOpen(false)}
                            className="mx-2 my-1 block min-h-9 rounded bg-transparent px-3 py-2 text-left text-base font-semibold leading-6 text-slate-700 transition hover:bg-[#f0faf8] hover:text-clinical focus-visible:bg-[#f0faf8] focus-visible:text-clinical"
                        >
                            <span aria-hidden="true" className="mr-2 inline-block">
                                <NavigationIcon name="account" />
                            </span>
                            My Profile
                        </NavLink>
                        <NavLink
                            to={accountPath}
                            onClick={() => setOpen(false)}
                            className="mx-2 my-1 block min-h-9 rounded bg-transparent px-3 py-2 text-left text-base font-semibold leading-6 text-slate-700 transition hover:bg-[#f0faf8] hover:text-clinical focus-visible:bg-[#f0faf8] focus-visible:text-clinical"
                        >
                            <span aria-hidden="true" className="mr-2 inline-block">
                                <NavigationIcon name="settings" />
                            </span>
                            Account Settings
                        </NavLink>
                        <button
                            type="button"
                            ref={lastActionRef}
                            disabled={loggingOut}
                            onClick={() => void onLogout()}
                            className="mx-2 mt-1 flex min-h-9 w-[calc(100%-1rem)] items-center rounded bg-transparent px-3 py-2 text-left text-base font-semibold leading-6 text-red-700 transition hover:bg-[#fff1f1] focus-visible:bg-[#fff1f1]"
                        >
                            <IconLogout aria-hidden="true" className="mr-2 h-4 w-4" />
                            {loggingOut ? 'Signing Out…' : 'Sign Out'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
