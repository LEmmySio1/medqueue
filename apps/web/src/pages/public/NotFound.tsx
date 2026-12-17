import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

/** Displays the public 404 page. @example <NotFound /> */
export default function NotFound() {
    return (
        <PublicPortalLayout>
            <main className="flex flex-1 px-6 py-16 sm:px-10 lg:px-12">
                <section
                    aria-labelledby="not-found-title"
                    className="mx-auto grid w-full max-w-7xl content-center gap-12 py-8 lg:min-h-[34rem] lg:grid-cols-[minmax(0,1.1fr)_minmax(20rem,.9fr)] lg:gap-20"
                >
                    <div className="flex flex-col justify-center">
                        <p className="font-mono text-xs font-bold uppercase tracking-[.22em] text-teal-700">
                            Page Not Found
                        </p>
                        <p
                            className="mt-5 tabular-nums text-[clamp(9rem,24vw,19rem)] font-black leading-none text-teal-950"
                            aria-hidden="true"
                        >
                            404
                        </p>
                        <p className="mt-6 max-w-lg text-pretty text-base leading-7 text-slate-600 sm:text-lg">
                            The address may be incomplete, or the page may have moved. Let’s get you back to a useful
                            starting point.
                        </p>
                    </div>
                    <div className="flex flex-col justify-center border-t border-teal-200 pt-10 lg:border-t-0 lg:border-l lg:pl-16 lg:pt-0">
                        <div
                            className="grid size-12 place-items-center rounded-full bg-teal-100 text-xl font-black text-teal-800"
                            aria-hidden="true"
                        >
                            ?
                        </div>
                        <h1
                            id="not-found-title"
                            className="mt-6 max-w-md text-balance text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl"
                        >
                            This page is not part of the care pathway.
                        </h1>
                        <p className="mt-4 max-w-md text-pretty text-sm leading-6 text-slate-600">
                            Return to MedQueue Flow to find care, manage appointments, or continue to your portal.
                        </p>
                        <div className="mt-8">
                            <a
                                href="/"
                                className="inline-flex min-h-11 items-center justify-center rounded border border-clinical bg-clinical px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-800/25"
                            >
                                Return To Home
                            </a>
                        </div>
                    </div>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
