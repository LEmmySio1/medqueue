import { Fragment, useState } from 'react';
import { IconCalendarPlus, IconShieldCheck } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { session } from '../../api';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout.tsx';
import CareDirectorySearch from '../../shared/components/CareDirectorySearch';
import type { CareSearchResult, CareSearchScope } from '../../utils/careDirectory';
import PatientBookingModal, { type PatientBookingContext } from './PatientBookingModal.tsx';
import PreviouslyVisitedFacilities from './PreviouslyVisitedFacilities';
import PatientVisitOverview from './PatientVisitOverview';

/** Patient-side Find Care page with scoped doctor/facility search. @example <PatientHome /> */
export default function PatientHome() {
    const navigate = useNavigate();
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    const [bookingContext, setBookingContext] = useState<PatientBookingContext | null>(null);
    if (!current) return null;
    return (
        <PatientDashboardLayout>
            <div className="patient-find-care">
                <section className="patient-care-hero">
                    <div className="max-w-2xl">
                        <p className="font-mono text-xs font-bold uppercase tracking-[.2em] text-teal-700">
                            Patient care portal
                        </p>
                        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            Find the right care.
                        </h1>
                        <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
                            Search clinicians, specializations, and facilities, then request a time that works for you.
                        </p>
                    </div>
                    <ol className="patient-care-hero__steps" aria-label="How booking works">
                        <li>
                            <IconShieldCheck aria-hidden="true" className="size-5 text-teal-700" stroke={1.8} />
                            <span>
                                <span className="patient-care-hero__step-number">Step 1</span>
                                Search trusted care below
                            </span>
                        </li>
                        <li>
                            <IconCalendarPlus aria-hidden="true" className="size-5 text-teal-700" stroke={1.8} />
                            <span>
                                <span className="patient-care-hero__step-number">Step 2</span>
                                Request a visit from a result
                            </span>
                        </li>
                    </ol>
                </section>
                <Fragment key={current.email}>
                    <PatientVisitOverview token={current.token} />
                    <PreviouslyVisitedFacilities
                        token={current.token}
                        onBook={(facilityId) =>
                            setBookingContext({ facilityId: String(facilityId), doctorId: '', source: 'facility' })
                        }
                    />
                </Fragment>
                <CareDirectorySearch
                    token={current.token}
                    audience="patient"
                    onPatientBook={(result: CareSearchResult, scope: CareSearchScope) =>
                        setBookingContext({
                            facilityId:
                                scope === 'facility' ? String(result.id ?? '') : String(result.facilityId ?? ''),
                            doctorId: scope === 'facility' ? '' : String(result.id ?? ''),
                            source: scope,
                        })
                    }
                />
            </div>
            {bookingContext && (
                <PatientBookingModal
                    token={current.token}
                    context={bookingContext}
                    onClose={() => setBookingContext(null)}
                    onBooked={() => navigate('/patient/appointments')}
                />
            )}
        </PatientDashboardLayout>
    );
}
