import RowsPerPageDropdown from '../../shared/components/RowsPerPageDropdown';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { request, session } from '../../api';
import PasswordField from '../../shared/components/PasswordField';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import {
    ConfirmDialog,
    LoadingState,
    ListLoadingOverlay,
    Notice,
    PageActions,
    Pagination,
    RecordDetailGrid,
    RecordDetailSection,
    RefreshListButton,
} from '../../shared/components';
import Modal from '../../shared/components/Modal';
import UserAvatar from '../../shared/components/UserAvatar';
import { formatDisplayInstantDate } from '../../utils/dateTime';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';

/**
 * Defines the member type.
 * @example
 * const value: Member = undefined as Member;
 */

type Member = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents first Name.
     * @type {string}
     * @example
     * firstName: undefined
     */

    firstName: string;

    /**
     * Represents last Name.
     * @type {string}
     * @example
     * lastName: undefined
     */

    lastName: string;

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

    /**
     * Represents added At.
     * @type {string | null}
     * @example
     * addedAt: undefined
     */

    addedAt: string | null;

    /**
     * Represents avatar Url.
     * @type {string | null | undefined}
     * @example
     * avatarUrl: undefined
     */

    avatarUrl?: string | null;
};

/**
 * Defines the specialization type.
 * @example
 * const value: Specialization = undefined as Specialization;
 */

type Specialization = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */
    id: number;
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */
    name: string;
};

/**
 * Defines the member Page type.
 * @example
 * const value: MemberPage = undefined as MemberPage;
 */

type MemberPage = {
    /**
     * Represents rows.
     * @type {Member[]}
     * @example
     * rows: undefined
     */
    rows: Member[];
    /**
     * Represents page.
     * @type {number}
     * @example
     * page: undefined
     */
    page: number;
    /**
     * Represents page Size.
     * @type {number}
     * @example
     * pageSize: undefined
     */
    pageSize: number;
    /**
     * Represents total.
     * @type {number}
     * @example
     * total: undefined
     */
    total: number;
    /**
     * Represents total Pages.
     * @type {number}
     * @example
     * totalPages: undefined
     */
    totalPages: number;
};

/**
 * Performs the token operation.
 * @returns () => string, the result of the operation.
 * @example
 * token()
 */

const token = () => session()?.token ?? '';

/**
 * Performs the facility Id operation.
 * @returns () => string, the result of the operation.
 * @example
 * facilityId()
 */

const facilityId = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/**
 * Performs the member Role Label operation.
 * @param role - string, used as input for role.
 * @returns (role: string) => string, the result of the operation.
 * @example
 * memberRoleLabel()
 */

const memberRoleLabel = (role: string) =>
    ({ admin: 'Administrator', doctor: 'Doctor', nurse: 'Nurse', staff: 'Staff' })[role] ?? role;

/**
 * Performs the member Added Label operation.
 * @param value - string | null, used as input for value.
 * @returns (value: string | null) => string, the result of the operation.
 * @example
 * memberAddedLabel()
 */

const memberAddedLabel = (value: string | null) => formatDisplayInstantDate(value);

/**
 * Renders facility-scoped workforce management, including member search, creation, editing, and removal.
 *
 * @returns The authorized facility member-management page.
 * @example
 * <Members />
 */
export default function Members() {
    /**
     * Stores [result, set Result] for the current UI state or rendering flow.
     * @type {[MemberPage, import("react").Dispatch<import("react").SetStateAction<MemberPage>>]}
     * @example
     * const [result, setResult] = value;
     */

    const [result, setResult] = useState<MemberPage>({ rows: [], page: 1, pageSize: 20, total: 0, totalPages: 1 });

    /**
     * Stores [specializations, set Specializations] for the current UI state or rendering flow.
     * @type {[Specialization[], import("react").Dispatch<import("react").SetStateAction<Specialization[]>>]}
     * @example
     * const [specializations, setSpecializations] = value;
     */

    const [specializations, setSpecializations] = useState<Specialization[]>([]);

    /**
     * Stores [role, set Role] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [role, setRole] = value;
     */

    const [role, setRole] = useState('');

    /**
     * Stores [specialization Id, set Specialization Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [specializationId, setSpecializationId] = value;
     */

    const [specializationId, setSpecializationId] = useState('');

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
     * Stores [creating, set Creating] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [creating, setCreating] = value;
     */

    const [creating, setCreating] = useState(false);

    /**
     * Stores [updating, set Updating] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [updating, setUpdating] = value;
     */

    const [updating, setUpdating] = useState(false);

    /**
     * Stores [search, set Search] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [search, setSearch] = value;
     */

    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search);
    const [memberRoleFilter, setMemberRoleFilter] = useState('');

    /**
     * Stores [page, set Page] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [page, setPage] = value;
     */

    const [page, setPage] = useState(1);

    /**
     * Stores [page Size, set Page Size] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [pageSize, setPageSize] = value;
     */

    const [pageSize, setPageSize] = useState(20);

    /**
     * Stores [editing, set Editing] for the current UI state or rendering flow.
     * @type {[Member | null, import("react").Dispatch<import("react").SetStateAction<Member | null>>]}
     * @example
     * const [editing, setEditing] = value;
     */

    const [editing, setEditing] = useState<Member | null>(null);

    const [editConfirmation, setEditConfirmation] = useState<Member | null>(null);

    /**
     * Stores [edit Error, set Edit Error] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [editError, setEditError] = value;
     */

    const [editError, setEditError] = useState('');

    /**
     * Stores [removing, set Removing] for the current UI state or rendering flow.
     * @type {[Member | null, import("react").Dispatch<import("react").SetStateAction<Member | null>>]}
     * @example
     * const [removing, setRemoving] = value;
     */

    const [removing, setRemoving] = useState<Member | null>(null);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(false);

    /**
     * Stores [checking Email, set Checking Email] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [checkingEmail, setCheckingEmail] = value;
     */

    const [checkingEmail, setCheckingEmail] = useState(false);

    /**
     * Performs the load operation.
     * @param requestedPage - number, used as input for requested Page.
     * @param requestedSearch - string, used as input for requested Search.
     * @returns (requestedPage?: number, requestedSearch?: string) => Promise<void>, the result of the operation.
     * @example
     * load()
     */

    const load = (requestedPage = page, requestedSearch = debouncedSearch, requestedRole = memberRoleFilter) => {
        setLoading(true);

        /**
         * Stores query for the current UI state or rendering flow.
         * @type {URLSearchParams}
         * @example
         * const query = value;
         */

        const query = new URLSearchParams({
            facilityId: facilityId(),
            page: String(requestedPage),
            pageSize: String(pageSize),
        });
        if (requestedSearch.trim()) query.set('search', requestedSearch.trim());
        if (requestedRole) query.set('role', requestedRole);
        return request<{
            /**
             * Represents data.
             * @type {MemberPage}
             * @example
             * data: undefined
             */
            data: MemberPage;
        }>(`/admin/members?${query}`, { token: token() })
            .then((response) => setResult(response.data))
            .catch((error: Error) => setNotice(error.message))
            .finally(() => setLoading(false));
    };
    useRealtimeInvalidation(() => void load());

    useEffect(() => {
        void load();
    }, [page, pageSize, debouncedSearch, memberRoleFilter]);
    useEffect(() => {
        /**
         * Performs the reload For Facility operation.
         * @returns () => void, the result of the operation.
         * @example
         * reloadForFacility()
         */

        const reloadForFacility = () => {
            setPage(1);
            void load(1);
        };
        window.addEventListener('medqueue-facility-change', reloadForFacility);
        request<{
            /**
             * Represents data.
             * @type {{ rows?: Specialization[]; data?: Specialization[]; }}
             * @example
             * data: undefined
             */
            data: {
                /**
                 * Represents rows.
                 * @type {Specialization[] | undefined}
                 * @example
                 * rows: undefined
                 */
                rows?: Specialization[];
                /**
                 * Represents data.
                 * @type {Specialization[] | undefined}
                 * @example
                 * data: undefined
                 */
                data?: Specialization[];
            };
        }>('/resources/specializations?page=1&pageSize=100', { token: token() })
            .then((response) => setSpecializations(response.data.rows ?? response.data.data ?? []))
            .catch((error: Error) => setNotice(error.message));
        return () => window.removeEventListener('medqueue-facility-change', reloadForFacility);
    }, []);

    /**
     * Performs the create operation.
     * @param event - FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * create()
     */

    const create = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (creating) return;

        /**
         * Stores form for the current UI state or rendering flow.
         * @type {EventTarget & HTMLFormElement}
         * @example
         * const form = value;
         */

        const form = event.currentTarget;

        /**
         * Stores values for the current UI state or rendering flow.
         * @type {Record<string, string>}
         * @example
         * const values = value;
         */

        const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
        if (!values.email || !values.firstName || !values.lastName || !values.password || !values.role) {
            setNotice('Complete all required member details to continue.');
            setNoticeTone('danger');
            return;
        }
        if (values.password.length < 8) {
            setNotice('Temporary password must have at least 8 characters.');
            setNoticeTone('danger');
            return;
        }
        if (values.role === 'doctor' && !values.specializationId) {
            setNotice('Choose a specialization for the doctor.');
            setNoticeTone('danger');
            return;
        }
        try {
            setCreating(true);

            /**
             * Stores body for the current UI state or rendering flow.
             * @type {Record<string, string>}
             * @example
             * const body = value;
             */

            const body = values;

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
            }>('/admin/members', {
                method: 'POST',
                token: token(),
                body: {
                    ...body,
                    facilityId: Number(facilityId()),
                    specializationId: body.specializationId ? Number(body.specializationId) : undefined,
                },
            });
            setNotice(response.message);
            setNoticeTone('success');
            form.reset();
            setRole('');
            setSpecializationId('');
            setPage(1);
            await load(1);
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable to create member.');
            setNoticeTone('danger');
        } finally {
            setCreating(false);
        }
    };

    /**
     * Performs the update operation.
     * @param event - FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * update()
     */

    const update = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing || updating) return;

        /**
         * Stores body for the current UI state or rendering flow.
         * @type {{ [k: string]: FormDataEntryValue; }}
         * @example
         * const body = value;
         */

        const body = Object.fromEntries(new FormData(event.currentTarget));
        if (!String(body.firstName ?? '').trim() || !String(body.lastName ?? '').trim()) {
            setEditError('Complete both name fields to continue.');
            return;
        }
        try {
            setUpdating(true);
            setEditError('');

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
            }>(`/admin/members/${editing.id}`, {
                method: 'PUT',
                token: token(),
                body: { facilityId: Number(facilityId()), firstName: body.firstName, lastName: body.lastName },
            });
            setNotice(response.message);
            setNoticeTone('success');
            setEditing(null);
            await load();
        } catch (error) {
            /**
             * Stores message for the current UI state or rendering flow.
             * @type {string}
             * @example
             * const message = value;
             */

            const message = error instanceof Error ? error.message : 'Unable to update member.';
            setNotice(message);
            setNoticeTone('danger');
            setEditError(message);
        } finally {
            setUpdating(false);
        }
    };

    /**
     * Performs the remove operation.
     * @param member - Member, used as input for member.
     * @returns (member: Member) => Promise<void>, the result of the operation.
     * @example
     * remove()
     */

    const removeBusy = useRef(false);
    const [removePending, setRemovePending] = useState(false);
    const remove = async (member: Member) => {
        if (removeBusy.current) return;
        removeBusy.current = true;
        setRemovePending(true);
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
            }>(`/admin/members/${member.id}?facilityId=${facilityId()}`, { method: 'DELETE', token: token() });
            setNotice(response.message);
            setNoticeTone('success');

            /**
             * Stores next Page for the current UI state or rendering flow.
             * @type {number}
             * @example
             * const nextPage = value;
             */

            const nextPage = result.rows.length === 1 && page > 1 ? page - 1 : page;
            setPage(nextPage);
            await load(nextPage);
            setRemoving(null);
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable to remove member.');
            setNoticeTone('danger');
        } finally {
            removeBusy.current = false;
            setRemovePending(false);
        }
    };

    /**
     * Performs the lookup Member operation.
     * @param event - import("react").FocusEvent<HTMLInputElement, Element>, used as input for event.
     * @returns (event: React.FocusEvent<HTMLInputElement>) => Promise<void>, the result of the operation.
     * @example
     * lookupMember()
     */

    const lookupMember = async (event: React.FocusEvent<HTMLInputElement>) => {
        if (creating) return;

        /**
         * Stores email for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const email = value;
         */

        const email = event.currentTarget.value.trim();
        if (!/^\S+@\S+\.\S+$/.test(email)) return;

        /**
         * Stores form for the current UI state or rendering flow.
         * @type {HTMLFormElement | null}
         * @example
         * const form = value;
         */

        const form = event.currentTarget.form;
        setCheckingEmail(true);
        try {
            /**
             * Stores response for the current UI state or rendering flow.
             * @type {{ data: { firstName?: string; lastName?: string; role?: string; } | null; }}
             * @example
             * const response = value;
             */

            const response = await request<{
                /**
                 * Represents data.
                 * @type {{ firstName?: string; lastName?: string; role?: string; } | null}
                 * @example
                 * data: undefined
                 */
                data: {
                    /**
                     * Represents first Name.
                     * @type {string | undefined}
                     * @example
                     * firstName: undefined
                     */
                    firstName?: string;
                    /**
                     * Represents last Name.
                     * @type {string | undefined}
                     * @example
                     * lastName: undefined
                     */
                    lastName?: string;
                    /**
                     * Represents role.
                     * @type {string | undefined}
                     * @example
                     * role: undefined
                     */
                    role?: string;
                } | null;
            }>(`/admin/members/lookup?email=${encodeURIComponent(email)}`, { token: token() });
            if (response.data && form) {
                (form.elements.namedItem('firstName') as HTMLInputElement).value = response.data.firstName ?? '';
                (form.elements.namedItem('lastName') as HTMLInputElement).value = response.data.lastName ?? '';
                if (response.data.role && ['admin', 'doctor', 'nurse', 'staff'].includes(response.data.role))
                    setRole(response.data.role);
            }
        } catch {
            /* New email or unavailable lookup; creation validation remains authoritative. */
        } finally {
            setCheckingEmail(false);
        }
    };

    return (
        <div>
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Facility Workforce</p>
                        <h1 className="mt-1 text-3xl font-extrabold">Members</h1>
                    </div>
                </div>
            </section>
            <div className="mt-6">
                <PageActions
                    attached
                    search={
                        <input
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            className="min-h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm outline-teal-600 sm:w-[22rem]"
                            placeholder="Search Assigned Members"
                            aria-label="Search Assigned Members"
                        />
                    }
                >
                    <RefreshListButton onClick={() => void load()} loading={loading} />
                    <SearchableDropdown
                        value={memberRoleFilter}
                        onChange={(value) => {
                            setMemberRoleFilter(value);
                            setPage(1);
                        }}
                        aria-label="Filter members by role"
                        placeholder="All roles"
                        searchPlaceholder="Search roles"
                        options={[
                            { value: '', label: 'All roles' },
                            { value: 'admin', label: 'Administrator' },
                            { value: 'doctor', label: 'Doctor' },
                            { value: 'nurse', label: 'Nurse' },
                            { value: 'staff', label: 'Staff' },
                        ]}
                    />
                </PageActions>
            </div>
            {notice && (
                <div className="mt-5">
                    <Notice tone={noticeTone}>{notice}</Notice>
                </div>
            )}
            {loading && <LoadingState />}
            <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_2fr]">
                <form
                    noValidate
                    onSubmit={create}
                    className="self-start rounded border border-slate-200 bg-white p-5 shadow-sm"
                >
                    <h2 className="font-bold">Add Member</h2>
                    <fieldset disabled={creating} className="mt-4 grid gap-3 disabled:opacity-70">
                        <input
                            required
                            name="email"
                            type="email"
                            placeholder="Email Address"
                            onBlur={lookupMember}
                            className="rounded border p-2.5"
                        />
                        {checkingEmail && <span className="text-xs text-slate-500">Checking email…</span>}
                        <input required name="firstName" placeholder="First Name" className="rounded border p-2.5" />
                        <input required name="lastName" placeholder="Last Name" className="rounded border p-2.5" />
                        <PasswordField
                            label="Temporary Password"
                            name="password"
                            required
                            minLength={8}
                            autoComplete="new-password"
                        />
                        <input type="hidden" name="role" value={role} />
                        <SearchableDropdown
                            disabled={creating}
                            value={role}
                            onChange={(value) => {
                                setRole(value);
                                if (value !== 'doctor') setSpecializationId('');
                            }}
                            placeholder="Select Role"
                            searchPlaceholder="Search Roles"
                            options={[
                                { value: 'doctor', label: 'Doctor', description: 'Clinical care and schedules' },
                                { value: 'nurse', label: 'Nurse', description: 'Patient care coordination' },
                                { value: 'staff', label: 'Staff', description: 'Facility operations support' },
                                { value: 'admin', label: 'Administrator', description: 'Facility administration' },
                            ]}
                        />
                        {role === 'doctor' && (
                            <>
                                <input type="hidden" name="specializationId" value={specializationId} />
                                <SearchableDropdown
                                    disabled={creating}
                                    value={specializationId}
                                    onChange={setSpecializationId}
                                    placeholder="Select Specialization"
                                    searchPlaceholder="Search Specializations"
                                    options={specializations.map((item) => ({
                                        value: String(item.id),
                                        label: item.name,
                                        description: 'Doctor clinical specialization',
                                    }))}
                                />
                            </>
                        )}
                        <button className="rounded bg-clinical px-4 py-2.5 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60">
                            {creating ? 'Creating…' : 'Create Member'}
                        </button>
                    </fieldset>
                </form>
                <section className="self-start overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                    <div className="member-list-header border-b border-slate-100 bg-teal-50/50 p-5">
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                            Facility Workforce
                        </p>
                        <h2 className="mt-1 font-bold">Assigned Members</h2>
                        <p className="mt-1 text-sm text-slate-500">{result.total} Assigned To This Facility</p>
                    </div>
                    <div className="member-list relative divide-y divide-slate-100">
                        {loading && !result.rows.length ? (
                            <p role="status" className="p-5 text-sm text-slate-500">
                                Loading Assigned Members…
                            </p>
                        ) : result.rows.length ? (
                            result.rows.map((member) => (
                                <div key={member.id} className="flex items-center justify-between gap-4 p-4">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <UserAvatar
                                            avatarUrl={member.avatarUrl}
                                            name={`${member.firstName} ${member.lastName}`}
                                            token={token()}
                                        />
                                        <div className="min-w-0">
                                            <b className="block truncate">
                                                {member.firstName} {member.lastName}
                                            </b>
                                            <p className="text-sm text-slate-500">
                                                {memberAddedLabel(member.addedAt)} · {memberRoleLabel(member.role)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                        <button
                                            onClick={() => {
                                                setEditConfirmation(member);
                                            }}
                                            className="inline-flex min-h-8 items-center rounded border border-sky-700 bg-sky-700 px-2.5 py-1 text-xs font-bold text-white transition-colors hover:border-sky-800 hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => setRemoving(member)}
                                            className="inline-flex min-h-8 items-center rounded border border-red-700 bg-red-600 px-2.5 py-1 text-xs font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="p-5 text-sm text-slate-500">No Assigned Members Match This Search.</p>
                        )}
                        {loading && result.rows.length > 0 && <ListLoadingOverlay label="Refreshing members" />}
                    </div>
                    <div className="border-t border-slate-200 p-4">
                        <Pagination page={page} totalPages={result.totalPages} onPageChange={setPage}>
                            <RowsPerPageDropdown
                                value={pageSize}
                                onChange={(rows) => {
                                    setPageSize(rows);
                                    setPage(1);
                                }}
                            />
                        </Pagination>
                    </div>
                </section>
            </div>
            {editing && (
                <Modal
                    title="Edit Member"
                    onClose={() => setEditing(null)}
                    isSubmitting={updating}
                    closeLabel="Cancel"
                    footerActions={
                        <button
                            type="submit"
                            form="edit-member-form"
                            disabled={updating}
                            className="rounded border border-clinical bg-clinical px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-60"
                        >
                            {updating ? 'Saving…' : 'Save Changes'}
                        </button>
                    }
                >
                    <div className="space-y-5">
                        <RecordDetailSection eyebrow="Facility workforce" title="Member record">
                            <RecordDetailGrid
                                items={[
                                    { label: 'Role', value: memberRoleLabel(editing.role) },
                                    { label: 'Account email', value: editing.email, fullWidth: true },
                                ]}
                            />
                        </RecordDetailSection>
                        {editError && <Notice tone="danger">{editError}</Notice>}
                        <form id="edit-member-form" noValidate onSubmit={update}>
                            <fieldset disabled={updating} className="grid gap-4 disabled:opacity-70">
                                <legend className="mb-3 text-sm font-extrabold text-slate-900">Identity details</legend>
                                <label
                                    className="grid gap-2 text-sm font-bold text-slate-800"
                                    htmlFor="edit-member-first-name"
                                >
                                    First name
                                    <input
                                        id="edit-member-first-name"
                                        required
                                        name="firstName"
                                        defaultValue={editing.firstName}
                                        className="min-h-11 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
                                    />
                                </label>
                                <label
                                    className="grid gap-2 text-sm font-bold text-slate-800"
                                    htmlFor="edit-member-last-name"
                                >
                                    Last name
                                    <input
                                        id="edit-member-last-name"
                                        required
                                        name="lastName"
                                        defaultValue={editing.lastName}
                                        className="min-h-11 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
                                    />
                                </label>
                            </fieldset>
                        </form>
                    </div>
                </Modal>
            )}
            <ConfirmDialog
                isOpen={!!editConfirmation}
                title="Edit facility member?"
                description={
                    editConfirmation
                        ? `You are about to edit ${editConfirmation.firstName} ${editConfirmation.lastName}, a ${memberRoleLabel(editConfirmation.role)} assigned to this facility.`
                        : ''
                }
                confirmLabel="Review and edit"
                tone="warning"
                icon="✎"
                onCancel={() => setEditConfirmation(null)}
                onConfirm={() => {
                    setEditError('');
                    setEditing(editConfirmation);
                    setEditConfirmation(null);
                }}
            />
            <ConfirmDialog
                isOpen={!!removing}
                title="Remove Member?"
                description={
                    removing
                        ? `Remove ${removing.firstName} ${removing.lastName} from this facility? Their account remains active.`
                        : ''
                }
                onCancel={() => setRemoving(null)}
                confirmDisabled={removePending}
                onConfirm={() => removing && void remove(removing)}
            />
        </div>
    );
}
