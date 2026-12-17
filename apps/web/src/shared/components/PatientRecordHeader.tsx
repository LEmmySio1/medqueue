import { patientInitials } from './recordDetails';

/** Establishes patient identity and record context at the start of a clinical detail dialog. @example <PatientRecordHeader name="Maria Santos" patientId="42" context="Facility Patient Record" /> */
export function PatientRecordHeader({
    name,
    patientId,
    context,
}: {
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */

    name: string;

    /**
     * Represents patient Id.
     * @type {string}
     * @example
     * patientId: undefined
     */

    patientId: string;

    /**
     * Represents context.
     * @type {string}
     * @example
     * context: undefined
     */

    context: string;
}) {
    return (
        <section className="overflow-hidden rounded border border-teal-900/10 bg-white text-slate-900 shadow-sm">
            <div className="border-b border-teal-900/10 bg-teal-950 px-5 py-3 text-teal-50 sm:px-6">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em]">{context}</p>
            </div>
            <div className="grid gap-5 px-5 py-6 sm:px-6 lg:grid-cols-[auto_1fr] lg:items-center">
                <div className="grid size-16 shrink-0 place-items-center rounded-full border border-teal-200 bg-teal-50 text-xl font-extrabold tracking-wide text-teal-800">
                    {patientInitials(name)}
                </div>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="truncate text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                            {name}
                        </h1>
                        <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-teal-900">
                            Authorized record
                        </span>
                    </div>
                    <dl className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
                        <div>
                            <dt className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">
                                Record type
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-slate-800">
                                Patient identity and care history
                            </dd>
                        </div>
                        <div>
                            <dt className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">
                                Patient ID
                            </dt>
                            <dd className="mt-1 font-mono text-sm font-bold tracking-wide text-slate-800">
                                {patientId}
                            </dd>
                        </div>
                    </dl>
                </div>
            </div>
        </section>
    );
}
