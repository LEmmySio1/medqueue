import CareDirectorySearch from '../../shared/components/CareDirectorySearch';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

/** Provides public, privacy-safe search for active doctors and care facilities. @example <FindCare /> */
export default function FindCare() {
    return (
        <PublicPortalLayout>
            <main
                className="mx-auto w-full max-w-7xl flex-1 px-6 py-12 sm:px-10 sm:py-16 lg:px-12"
                aria-labelledby="care-search-heading"
            >
                <div className="rounded-[1.5rem] border border-teal-950/10 bg-[linear-gradient(135deg,#f4fffc,#e1f5f0)] px-6 py-10 shadow-sm sm:px-10">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Care Directory</p>
                    <h1
                        id="care-search-heading"
                        className="mt-3 text-4xl font-extrabold tracking-tight text-teal-950 sm:text-5xl"
                    >
                        Find care
                    </h1>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                        Search active doctors and care facilities across the MedQueue Flow network. Results show only
                        privacy-safe public details.
                    </p>
                </div>
                <div className="mt-8 w-full rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-[0_1.5rem_3rem_rgba(15,118,110,.08)] sm:p-7">
                    <CareDirectorySearch audience="public" />
                </div>
            </main>
        </PublicPortalLayout>
    );
}
