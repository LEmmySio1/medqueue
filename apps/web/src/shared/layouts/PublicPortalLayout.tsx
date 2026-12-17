import { useLayoutEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { session, setPublicPortalTheme } from '../../api';
import { portalPathForRole, shouldShowPublicPortalLink } from '../../pages/public/portal';

/** Provides the shared public portal frame for every public page except sign-in. @example <PublicPortalLayout><Home /></PublicPortalLayout> */
export default function PublicPortalLayout({
    children,
}: {
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    useLayoutEffect(() => {
        setPublicPortalTheme(true);
        return () => setPublicPortalTheme(false);
    }, []);

    const current = session();
    const navigation: Array<{ to: string; label: string }> = [
        { to: '/', label: 'Home' },
        { to: '/our-network', label: 'Our Network' },
        { to: '/find-care', label: 'Find Care' },
        { to: '/explore', label: 'Explore' },
        { to: '/about', label: 'About Us' },
        { to: '/contact', label: 'Contact Us' },
    ];
    // Account actions stay beside the logo so phones never hide them inside the scrolling page links.
    const accountActions: Array<{ to: string; label: string; prominent?: boolean }> = current
        ? shouldShowPublicPortalLink(current)
            ? [{ to: portalPathForRole(current.role), label: 'My Portal', prominent: true }]
            : []
        : [
              { to: '/login', label: 'Sign In' },
              { to: '/register', label: 'Register', prominent: true },
          ];

    return (
        <div className="flex min-h-screen flex-col bg-[#f5fbfa] text-ink">
            <header className="sticky top-0 z-40 border-b border-teal-950/10 bg-white/85 px-4 py-3 shadow-[0_1px_0_rgba(15,118,110,.04)] backdrop-blur-xl sm:px-6 lg:px-12">
                <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-4">
                    <NavLink
                        to="/"
                        className="flex items-center gap-3 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        aria-label="MedQueue Flow Home"
                    >
                        <span
                            className="relative grid h-11 w-11 place-items-center rounded-xl bg-teal-950 text-lg font-extrabold text-white shadow-lg shadow-teal-900/15"
                            aria-hidden="true"
                        >
                            <span className="relative z-10">M</span>
                            <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-teal-300" />
                            <span className="absolute bottom-1.5 left-1.5 size-1 rounded-full bg-teal-100" />
                        </span>
                        <span>
                            <span className="block text-sm font-extrabold tracking-tight text-teal-950 sm:text-base">
                                MedQueue Flow
                            </span>
                            <span className="hidden font-mono text-[9px] uppercase tracking-[.16em] text-teal-700 sm:block sm:text-[10px]">
                                Connected Care Network
                            </span>
                        </span>
                    </NavLink>
                    <nav
                        aria-label="Main navigation"
                        className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100/90 p-1 text-sm font-bold text-slate-600 lg:order-none lg:w-auto"
                    >
                        {navigation.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.to === '/'}
                                className={({ isActive }) =>
                                    `whitespace-nowrap rounded-lg px-3 py-2 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                                        isActive
                                            ? 'bg-white text-teal-900 shadow-sm'
                                            : 'hover:bg-white/70 hover:text-teal-800'
                                    }`
                                }
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>
                    {accountActions.length > 0 && (
                        <div
                            aria-label="Account"
                            role="group"
                            className="order-2 flex items-center gap-2 lg:order-none"
                        >
                            {accountActions.map((item) => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    reloadDocument={item.to === '/admin'}
                                    className={({ isActive }) =>
                                        `whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-extrabold sm:px-3 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                                            item.prominent
                                                ? `${isActive ? 'bg-teal-800' : 'bg-teal-700'} text-white shadow-sm shadow-teal-900/20 hover:bg-teal-800`
                                                : `border ${isActive ? 'border-teal-700 bg-teal-50' : 'border-slate-300 bg-white'} text-teal-900 hover:border-teal-700 hover:bg-teal-50`
                                        }`
                                    }
                                >
                                    {item.label}
                                </NavLink>
                            ))}
                        </div>
                    )}
                </div>
            </header>
            <div className="flex flex-1 flex-col">{children}</div>
            <footer className="mt-auto border-t border-teal-950/10 bg-white px-6 py-10 lg:px-12">
                <div className="mx-auto grid max-w-7xl gap-8 text-center sm:grid-cols-[1fr_auto] sm:text-left">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.2em] text-teal-700">
                            Built for connected care
                        </p>
                        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
                            From finding a service to arranging the next step, MedQueue Flow keeps patients and
                            authorized teams working from timely information.
                        </p>
                    </div>
                    <nav
                        aria-label="Footer navigation"
                        className="flex flex-wrap justify-center gap-x-5 gap-y-2 self-center text-sm font-bold text-teal-700 sm:justify-end"
                    >
                        <NavLink to="/privacy" className="hover:text-teal-900 hover:underline">
                            Privacy
                        </NavLink>
                        <NavLink to="/agreement" className="hover:text-teal-900 hover:underline">
                            User Agreement
                        </NavLink>
                        <NavLink to="/contact" className="hover:text-teal-900 hover:underline">
                            Contact Us
                        </NavLink>
                    </nav>
                </div>
            </footer>
        </div>
    );
}
