/** Renders selected facility context for administrator-side directory pages. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import { ConfirmDialog } from '../../shared/components';
import FacilityCombobox from './shared/FacilityCombobox.tsx';
import { cacheFacilityContext, getCachedFacilityContext } from './shared/facilityContextCache';
import { displayLocation, type FacilityOption } from './shared/facilityLocation';

/**
 * Defines the facility type.
 * @example
 * const value: Facility = undefined as Facility;
 */

type Facility = FacilityOption;

/**
 * Stores switcher Roles for the current UI state or rendering flow.
 * @type {string[]}
 * @example
 * const switcherRoles = value;
 */

const switcherRoles = ['root', 'admin', 'doctor'];

/**
 * Stores assigned Facility Roles for the current UI state or rendering flow.
 * @type {string[]}
 * @example
 * const assignedFacilityRoles = value;
 */

const assignedFacilityRoles = ['staff', 'nurse'];

/** Displays selected facility context in the sidebar and the authorized switcher beside the account menu. */
export default function FacilityHeader() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    const token = current?.token;
    const role = current?.role;

    /**
     * Stores requested Facility for the current UI state or rendering flow.
     * @type {string | null}
     * @example
     * const requestedFacility = value;
     */

    const location = useLocation();
    const navigate = useNavigate();
    const requestedFacility = new URLSearchParams(location.search).get('facilityId');

    /**
     * Stores [facilities, set Facilities] for the current UI state or rendering flow.
     * @type {[FacilityOption[], import("react").Dispatch<import("react").SetStateAction<FacilityOption[]>>]}
     * @example
     * const [facilities, setFacilities] = value;
     */

    const [facilities, setFacilities] = useState<Facility[]>(() => getCachedFacilityContext(current?.token));

    /**
     * Stores [facility Id, set Facility Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [facilityId, setFacilityId] = value;
     */

    const [facilityId, setFacilityId] = useState(
        requestedFacility ?? sessionStorage.getItem('medqueue_active_facility') ?? '',
    );

    const [pendingFacilityId, setPendingFacilityId] = useState<string | null>(null);

    useEffect(() => {
        if (!token || !role || (!switcherRoles.includes(role) && !assignedFacilityRoles.includes(role))) return;
        const controller = new AbortController();
        request<{
            /**
             * Represents data.
             * @type {FacilityOption[]}
             * @example
             * data: undefined
             */
            data: Facility[];
        }>('/context/facilities', { token, signal: controller.signal })
            .then((result) => {
                if (controller.signal.aborted) return;
                cacheFacilityContext(token, result.data);
                setFacilities(result.data);

                /**
                 * Stores saved for the current UI state or rendering flow.
                 * @type {string | null}
                 * @example
                 * const saved = value;
                 */

                const saved = sessionStorage.getItem('medqueue_active_facility');

                /**
                 * Stores selected for the current UI state or rendering flow.
                 * @type {string}
                 * @example
                 * const selected = value;
                 */

                const selected =
                    [requestedFacility, saved].find((id) =>
                        result.data.some((facility) => String(facility.id) === id),
                    ) ?? String(result.data[0]?.id ?? '');
                setFacilityId(selected);
                if (sessionStorage.getItem('medqueue_active_facility') !== selected) {
                    sessionStorage.setItem('medqueue_active_facility', selected);
                    window.dispatchEvent(new Event('medqueue-facility-change'));
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) setFacilities([]);
            });
        return () => controller.abort();
    }, [role, token, requestedFacility]);

    if (!current || current.role === 'patient' || facilities.length === 0) return null;

    /**
     * Stores sidebar Slot for the current UI state or rendering flow.
     * @type {Element | null}
     * @example
     * const sidebarSlot = value;
     */

    const sidebarSlot = document.querySelector('[data-sidebar-facility-slot]');

    /**
     * Stores header Actions for the current UI state or rendering flow.
     * @type {Element | null}
     * @example
     * const headerActions = value;
     */

    const headerActions = document.querySelector('main > header > div:last-child');
    if (!sidebarSlot || !headerActions) return null;

    /**
     * Stores active Facility for the current UI state or rendering flow.
     * @type {FacilityOption}
     * @example
     * const activeFacility = value;
     */

    const activeFacility = facilities.find((facility) => String(facility.id) === facilityId) ?? facilities[0];
    if (assignedFacilityRoles.includes(current.role)) {
        return createPortal(
            <section className="admin-sidebar-facility -mx-5 border-y border-teal-300/15 bg-teal-400/10 px-5 py-4">
                <div className="text-[10px] font-bold uppercase tracking-[.16em] text-teal-200">Current Facility</div>
                <strong className="mt-2 block truncate text-sm text-white" title={activeFacility.name}>
                    {activeFacility.name}
                </strong>
                <p
                    className="mt-1 line-clamp-2 text-xs leading-5 text-teal-100/80"
                    title={displayLocation(activeFacility)}
                >
                    {displayLocation(activeFacility)}
                </p>
                <p className="mt-2 border-t border-teal-100/10 pt-2 text-[10px] font-semibold uppercase tracking-wide text-teal-200/70">
                    Assigned Facility
                </p>
            </section>,
            sidebarSlot,
        );
    }

    return (
        <>
            {createPortal(
                <section className="admin-sidebar-facility -mx-5 border-y border-teal-300/15 bg-teal-400/10 px-5 py-4">
                    <div className="text-[10px] font-bold uppercase tracking-[.16em] text-teal-200">
                        Current Facility
                    </div>
                    <strong className="mt-2 block truncate text-sm text-white" title={activeFacility.name}>
                        {activeFacility.name}
                    </strong>
                    <p
                        className="mt-1 line-clamp-2 text-xs leading-5 text-teal-100/80"
                        title={displayLocation(activeFacility)}
                    >
                        {displayLocation(activeFacility)}
                    </p>
                </section>,
                sidebarSlot,
            )}
            {facilities.length > 1 &&
                createPortal(
                    <label className="order-first inline-flex min-w-0 items-center gap-2 whitespace-nowrap text-[11px] font-extrabold text-slate-600">
                        <span className="shrink-0 text-[10px] uppercase tracking-[.08em] max-sm:hidden">Facility</span>
                        <div className="w-[clamp(12rem,24vw,17rem)] max-sm:w-[min(13rem,calc(100vw-8rem))]">
                            <FacilityCombobox
                                facilities={facilities}
                                value={facilityId}
                                onChange={(next) => {
                                    if (next === facilityId) return;
                                    setPendingFacilityId(next);
                                }}
                                showAddress
                                align="right"
                                showSelectedAddress={false}
                                searchPlaceholder="Search Facilities By Name Or Address"
                            />
                        </div>
                    </label>,
                    headerActions,
                )}

            <ConfirmDialog
                isOpen={Boolean(pendingFacilityId)}
                title="Switch facilities?"
                description={`You are about to leave ${activeFacility.name}. Any unsaved data will be disregarded.`}
                confirmLabel="Switch facility"
                tone="warning"
                icon="!"
                onCancel={() => setPendingFacilityId(null)}
                onConfirm={() => {
                    if (!pendingFacilityId) return;
                    const nextFacilityId = pendingFacilityId;
                    setPendingFacilityId(null);

                    setFacilityId(nextFacilityId);
                    sessionStorage.setItem('medqueue_active_facility', nextFacilityId);
                    window.dispatchEvent(new Event('medqueue-facility-change'));
                    if (requestedFacility) {
                        const params = new URLSearchParams(location.search);
                        params.delete('facilityId');
                        params.delete('requestId');
                        navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
                    }
                }}
            />
        </>
    );
}
