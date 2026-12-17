import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { type DragEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import {
    IconFile,
    IconFileMusic,
    IconFileSpreadsheet,
    IconFileTypePdf,
    IconFileTypePpt,
    IconFileWord,
    IconFileZip,
    IconMovie,
    IconPhoto,
    IconDownload,
    IconRestore,
    IconShare,
    IconTrash,
    IconTrashX,
    IconUpload,
    type Icon as TablerIcon,
} from '@tabler/icons-react';
import { SEPARATORS, WithContext as ReactTags, type Tag } from 'react-tag-input';
import { downloadManagedFile, request, session, uploadManagedFile } from '../../api.ts';
import { formatDisplayInstantDateTime } from '../../utils/dateTime.ts';
import { ConfirmDialog, EmailAddress, IconActionButton, Notice, StatusChip, TableSkeletonRows } from '.';
import Modal from './Modal.tsx';
import { TabbedPanel, TabbedUi } from './TabbedUi.tsx';

type Scope = 'facility' | 'root';
type FileAccessTab = 'people' | 'share' | 'network';
type FacilityRecipientTab = 'all' | 'doctors' | 'nurses' | 'staff' | 'administrators' | 'patients';
type ManagedFile = {
    id: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    accessType: 'public' | 'private';
    uploadedAt: string;
    uploadedByUserId?: number;
    isOwner?: boolean;
    sharedDirection?: 'shared-by-you' | 'shared-with-you';
    deletedAt?: string | null;
    totalCount?: number;
};
type Policy = { maxBytes: number; maxActiveFiles: number; allowed: Record<string, string[]> };
type FileRecipient = { id: number; displayName: string; email: string; role?: string };
const parseAllowedMimeTypes = (value: string): Record<string, string[]> => {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object')
        throw new Error('The policy must be a JSON object.');
    if (
        !Object.values(parsed).every((types) => Array.isArray(types) && types.every((type) => typeof type === 'string'))
    ) {
        throw new Error('Each category must contain an array of MIME-type strings.');
    }
    return parsed as Record<string, string[]>;
};
const jsonTokenPattern =
    /"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/g;

/** Creates syntax-colored JSON nodes without evaluating or injecting the policy source. */
const highlightJson = (value: string): ReactNode[] => {
    const nodes: ReactNode[] = [];
    let cursor = 0;
    let match: RegExpExecArray | null;
    while ((match = jsonTokenPattern.exec(value))) {
        if (match.index > cursor) nodes.push(value.slice(cursor, match.index));
        const token = match[0];
        const following = value.slice(match.index + token.length);
        const color = token.startsWith('"')
            ? /^\s*:/.test(following)
                ? 'text-rose-700'
                : 'text-sky-700'
            : 'text-violet-700';
        nodes.push(
            <span key={`${match.index}-${token}`} className={color}>
                {token}
            </span>,
        );
        cursor = match.index + token.length;
    }
    if (cursor < value.length) nodes.push(value.slice(cursor));
    return nodes;
};
const facilityRecipientTabs = [
    { value: 'all', label: 'All' },
    { value: 'doctors', label: 'Doctors' },
    { value: 'nurses', label: 'Nurses' },
    { value: 'staff', label: 'Staff' },
    { value: 'administrators', label: 'Administrators' },
    { value: 'patients', label: 'Patients' },
] as const;
const facilityRecipientRoles: Record<Exclude<FacilityRecipientTab, 'all'>, string> = {
    doctors: 'Doctor',
    nurses: 'Nurse',
    staff: 'Staff',
    administrators: 'Administrator',
    patients: 'Patient',
};
const bytes = (value: number) =>
    value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
const date = (value: string) => formatDisplayInstantDateTime(value);

/** Provides owner-scoped uploads and root-only file policy controls without exposing storage paths. */
export default function FileManager({ scope }: { scope: Scope }) {
    const current = session();
    const input = useRef<HTMLInputElement>(null);
    const jsonHighlight = useRef<HTMLPreElement>(null);
    const [files, setFiles] = useState<ManagedFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [removing, setRemoving] = useState<ManagedFile | null>(null);
    const [bulkRemoving, setBulkRemoving] = useState<ManagedFile[] | null>(null);
    const [restoring, setRestoring] = useState<ManagedFile | null>(null);
    const [hardDeleting, setHardDeleting] = useState<ManagedFile | null>(null);
    const [deletedDownload, setDeletedDownload] = useState<ManagedFile | null>(null);
    const [fileActionBusy, setFileActionBusy] = useState(false);
    const [policy, setPolicy] = useState<Policy | null>(null);
    const [persistent, setPersistent] = useState(true);
    const [savingPolicy, setSavingPolicy] = useState(false);
    const [allowedMimeTypesJson, setAllowedMimeTypesJson] = useState('');
    const [allowedMimeTypesError, setAllowedMimeTypesError] = useState('');
    const [rootTab, setRootTab] = useState<'files' | 'shared' | 'upload' | 'deleted' | 'policy'>('files');
    const [facilityTab, setFacilityTab] = useState<'your-files' | 'shared' | 'upload'>('your-files');
    const [sharing, setSharing] = useState<ManagedFile | null>(null);
    const [recipients, setRecipients] = useState<FileRecipient[]>([]);
    const [networkRecipients, setNetworkRecipients] = useState<FileRecipient[]>([]);
    const [permissions, setPermissions] = useState<{ userId: number; displayName: string; email: string }[]>([]);
    const [sharingBusy, setSharingBusy] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [sharingError, setSharingError] = useState('');
    const [networkQuery, setNetworkQuery] = useState('');
    const [selectedRecipients, setSelectedRecipients] = useState<FileRecipient[]>([]);
    const [recipientTab, setRecipientTab] = useState<FacilityRecipientTab>('all');
    const [fileAccessTab, setFileAccessTab] = useState<FileAccessTab>('people');
    const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
    const endpoint =
        scope === 'root'
            ? rootTab === 'deleted'
                ? '/root/files?all=true&deleted=true'
                : rootTab === 'shared'
                  ? '/root/files?all=true&shared=true'
                  : '/root/files?all=true'
            : facilityTab === 'shared'
              ? '/files?shared=true'
              : '/files';
    const load = async () => {
        if (!current?.token) return;
        setLoading(true);
        try {
            const result = await request<{ data: ManagedFile[] }>(endpoint, { token: current.token });
            setFiles(result.data);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Files could not be loaded.',
            });
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        void load();
    }, [current?.token, facilityTab, rootTab, scope]);
    // Live refresh of the file list; skipped while a share/remove/upload dialog or selection is open.
    useRealtimeInvalidation(() => {
        const busy = Boolean(
            sharing || removing || bulkRemoving || restoring || hardDeleting || deletedDownload || uploading,
        );
        if (!busy && !loading) void load();
    });
    useEffect(() => {
        if (scope !== 'root' || !current?.token) return;
        request<{ data: { policy: Policy; persistent: boolean } }>('/root/upload-policy', { token: current.token })
            .then((result) => {
                setPolicy(result.data.policy);
                setPersistent(result.data.persistent);
                setAllowedMimeTypesJson(JSON.stringify(result.data.policy.allowed, null, 2));
                setAllowedMimeTypesError('');
            })
            .catch((error: Error) => setNotice({ tone: 'danger', message: error.message }));
    }, [current?.token, scope]);
    const upload = async () => {
        if (!selectedFiles.length || !current?.token) return;
        setUploading(true);
        setUploadError('');
        setNotice(null);
        try {
            await Promise.all(selectedFiles.map((file) => uploadManagedFile(file, current.token, 'private')));
            setNotice({
                tone: 'success',
                message: `${selectedFiles.length} ${selectedFiles.length === 1 ? 'file was' : 'files were'} uploaded. Only you and people you authorize can download them.`,
            });
            setSelectedFiles([]);
            if (input.current) input.current.value = '';
            await load();
        } catch (error) {
            setUploadError(error instanceof Error ? error.message : 'File upload failed.');
        } finally {
            setUploading(false);
        }
    };
    const addFiles = (incoming: FileList | File[]) => {
        const additions = Array.from(incoming);
        setSelectedFiles((existing) => {
            const known = new Set(existing.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
            return [
                ...existing,
                ...additions.filter((file) => !known.has(`${file.name}:${file.size}:${file.lastModified}`)),
            ];
        });
    };
    const dropFiles = (event: DragEvent<HTMLButtonElement>) => {
        event.preventDefault();
        setIsDragging(false);
        addFiles(event.dataTransfer.files);
    };
    const openSharing = async (file: ManagedFile) => {
        if (!current?.token) return;
        const facilityId = sessionStorage.getItem('medqueue_active_facility');
        if (scope === 'facility' && !facilityId) {
            setNotice({ tone: 'danger', message: 'Choose a facility before managing download access.' });
            return;
        }
        setSharing(file);
        setSharingBusy(true);
        setSharingError('');
        setNetworkQuery('');
        setSelectedRecipients([]);
        setRecipientTab('all');
        setFileAccessTab('people');
        try {
            const [people, grants] = await Promise.all([
                request<{ data: FileRecipient[] }>(
                    `/files/recipients${scope === 'root' ? '' : `?facilityId=${encodeURIComponent(facilityId!)}`}`,
                    {
                        token: current.token,
                    },
                ),
                request<{ data: { userId: number; displayName: string; email: string }[] }>(
                    `/files/${file.id}/permissions`,
                    { token: current.token },
                ),
            ]);
            setRecipients(people.data);
            setPermissions(grants.data);
        } catch (error) {
            setSharingError(error instanceof Error ? error.message : 'Sharing options could not be loaded.');
        } finally {
            setSharingBusy(false);
        }
    };
    const searchNetworkRecipients = async (query: string) => {
        if (!current?.token) return;
        const facilityId = sessionStorage.getItem('medqueue_active_facility');
        if (scope === 'facility' && !facilityId) return;
        setNetworkQuery(query);
        try {
            const result = await request<{ data: FileRecipient[] }>(
                `/files/recipients${scope === 'root' ? '?' : `?facilityId=${encodeURIComponent(facilityId!)}&`}query=${encodeURIComponent(query)}`,
                { token: current.token },
            );
            setNetworkRecipients(result.data);
        } catch (error) {
            setSharingError(error instanceof Error ? error.message : 'Network users could not be loaded.');
        }
    };
    const grant = async (userId: number) => {
        if (!current?.token || !sharing) return;
        const facilityId = sessionStorage.getItem('medqueue_active_facility');
        if (scope === 'facility' && !facilityId) return;
        setSharingBusy(true);
        setSharingError('');
        try {
            await request(`/files/${sharing.id}/permissions`, {
                method: 'POST',
                token: current.token,
                body: { userId, ...(scope === 'facility' ? { facilityId: Number(facilityId) } : {}) },
            });
            const person = [...recipients, ...networkRecipients, ...selectedRecipients].find(
                (recipient) => recipient.id === userId,
            );
            if (person) setPermissions((rows) => [...rows, { ...person, userId }]);
            setSelectedRecipients((rows) => rows.filter((recipient) => recipient.id !== userId));
            setNotice({ tone: 'success', message: 'Download permission granted.' });
        } catch (error) {
            setSharingError(error instanceof Error ? error.message : 'Permission could not be granted.');
        } finally {
            setSharingBusy(false);
        }
    };
    const revoke = async (userId: number) => {
        if (!current?.token || !sharing) return;
        setSharingBusy(true);
        try {
            await request(`/files/${sharing.id}/permissions/${userId}`, { method: 'DELETE', token: current.token });
            setPermissions((rows) => rows.filter((permission) => permission.userId !== userId));
            setNotice({ tone: 'success', message: 'Download permission revoked.' });
        } catch (error) {
            setSharingError(error instanceof Error ? error.message : 'Permission could not be revoked.');
        } finally {
            setSharingBusy(false);
        }
    };
    const download = async (file: ManagedFile, deleted = false) => {
        if (!current?.token) return;
        try {
            const blob = await downloadManagedFile(file.id, current.token, deleted);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = file.originalFilename;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            setNotice({ tone: 'danger', message: error instanceof Error ? error.message : 'File download failed.' });
        }
    };
    const remove = async () => {
        if (!current?.token || !removing) return;
        setFileActionBusy(true);
        try {
            await request(`/files/${removing.id}`, { method: 'DELETE', token: current.token });
            setFiles((rows) => rows.filter((row) => row.id !== removing.id));
            setNotice({ tone: 'success', message: 'File deleted.' });
            setRemoving(null);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'File could not be deleted.',
            });
        } finally {
            setFileActionBusy(false);
        }
    };
    const requestRemoveMany = (selected: ManagedFile[]) => {
        if (selected.length === 1) setRemoving(selected[0]);
        else if (selected.length > 1) setBulkRemoving(selected);
    };
    const removeMany = async () => {
        if (!current?.token || !bulkRemoving?.length) return;
        setFileActionBusy(true);
        try {
            await request('/files', {
                method: 'DELETE',
                token: current.token,
                body: { ids: bulkRemoving.map((file) => file.id) },
            });
            const ids = new Set(bulkRemoving.map((file) => file.id));
            setFiles((rows) => rows.filter((row) => !ids.has(row.id)));
            setNotice({ tone: 'success', message: `${bulkRemoving.length} files deleted.` });
            setBulkRemoving(null);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Files could not be deleted.',
            });
        } finally {
            setFileActionBusy(false);
        }
    };
    const restore = async () => {
        if (!current?.token || !restoring) return;
        setFileActionBusy(true);
        try {
            await request(`/root/files/${restoring.id}/restore`, { method: 'POST', token: current.token });
            setFiles((rows) => rows.filter((row) => row.id !== restoring.id));
            setNotice({ tone: 'success', message: 'File restored to active files.' });
            setRestoring(null);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'File could not be restored.',
            });
        } finally {
            setFileActionBusy(false);
        }
    };
    const hardRemove = async () => {
        if (!current?.token || !hardDeleting) return;
        setFileActionBusy(true);
        try {
            await request(`/root/files/${hardDeleting.id}/hard`, { method: 'DELETE', token: current.token });
            setFiles((rows) => rows.filter((row) => row.id !== hardDeleting.id));
            setNotice({ tone: 'success', message: 'File permanently deleted.' });
            setHardDeleting(null);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'File could not be permanently deleted.',
            });
        } finally {
            setFileActionBusy(false);
        }
    };
    const downloadDeleted = async () => {
        if (!deletedDownload) return;
        setFileActionBusy(true);
        await download(deletedDownload, true);
        setFileActionBusy(false);
        setDeletedDownload(null);
    };
    const savePolicy = async () => {
        if (!current?.token || !policy || allowedMimeTypesError) return;
        setSavingPolicy(true);
        try {
            await request('/root/upload-policy', { method: 'PUT', token: current.token, body: policy });
            setNotice({ tone: 'success', message: 'Upload policy saved to persistent configuration.' });
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Upload policy could not be saved.',
            });
        } finally {
            setSavingPolicy(false);
        }
    };
    const updateAllowedMimeTypes = (value: string) => {
        setAllowedMimeTypesJson(value);
        try {
            const allowed = parseAllowedMimeTypes(value);
            setPolicy((currentPolicy) => (currentPolicy ? { ...currentPolicy, allowed } : currentPolicy));
            setAllowedMimeTypesError('');
        } catch (error) {
            setAllowedMimeTypesError(error instanceof Error ? error.message : 'Enter valid JSON.');
        }
    };
    const availableRecipients = recipients.filter(
        (recipient) => !permissions.some((permission) => permission.userId === recipient.id),
    );
    const visibleRecipients =
        scope === 'root' || recipientTab === 'all'
            ? availableRecipients
            : availableRecipients.filter((recipient) =>
                  recipient.role?.split(', ').includes(facilityRecipientRoles[recipientTab]),
              );
    const recipientTag = (recipient: FileRecipient): Tag => ({
        id: String(recipient.id),
        text: recipient.displayName,
        email: recipient.email,
        ...(recipient.role ? { role: recipient.role } : {}),
        className: '',
    });
    const searchableRecipients = networkRecipients
        .filter(
            (recipient) =>
                !permissions.some((permission) => permission.userId === recipient.id) &&
                !selectedRecipients.some((selected) => selected.id === recipient.id),
        )
        .map(recipientTag);
    return (
        <main className="w-full">
            <section className="portal-page-header">
                <div className="grid gap-5 p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-end">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            {scope === 'root' ? 'Network custody desk' : 'Personal file cabinet'}
                        </p>
                        <h1 className="mt-2 text-balance text-3xl font-extrabold text-slate-900 sm:text-4xl">
                            File Manager
                        </h1>
                        <p className="mt-3 max-w-2xl text-pretty text-sm leading-6 text-slate-600">
                            {scope === 'root'
                                ? 'Review managed files and maintain safe upload rules. Storage paths are never shown.'
                                : 'Your files stay private until you explicitly grant someone download access.'}
                        </p>
                    </div>
                </div>
            </section>
            {notice && (
                <div className="mt-6" aria-live="polite">
                    <Notice tone={notice.tone}>{notice.message}</Notice>
                </div>
            )}
            {scope === 'root' && (
                <TabbedUi
                    id="root-file-manager"
                    label="Root File Manager"
                    value={rootTab}
                    onChange={setRootTab}
                    className="mt-6"
                    items={[
                        { value: 'files', label: 'All managed files' },
                        { value: 'shared', label: 'Shared files' },
                        { value: 'upload', label: 'Upload files' },
                        { value: 'deleted', label: 'Deleted files' },
                        { value: 'policy', label: 'Policy' },
                    ]}
                />
            )}
            {scope === 'facility' && (
                <TabbedUi
                    id="facility-file-manager"
                    label="Files"
                    value={facilityTab}
                    onChange={setFacilityTab}
                    className="mt-6"
                    items={[
                        { value: 'your-files', label: 'My files' },
                        { value: 'shared', label: 'Shared' },
                        { value: 'upload', label: 'Upload files' },
                    ]}
                />
            )}
            {scope === 'root' && (
                <TabbedPanel id="root-file-manager" value="policy" selectedValue={rootTab} className="mt-6">
                    {policy && (
                        <section className="rounded border border-slate-200 bg-white p-5 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-extrabold text-teal-950">Upload policy</h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Future uploads only. The server keeps an additional safety denylist.
                                    </p>
                                </div>
                                <span
                                    className={`rounded px-2 py-1 text-xs font-bold ${persistent ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}
                                >
                                    {persistent ? 'Persistent storage configured' : 'Persistent storage unavailable'}
                                </span>
                            </div>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <label className="text-sm font-bold text-slate-700">
                                    Maximum file size (bytes)
                                    <input
                                        type="number"
                                        min="1"
                                        value={policy.maxBytes}
                                        onChange={(event) =>
                                            setPolicy({ ...policy, maxBytes: Number(event.target.value) })
                                        }
                                        className="mt-1 w-full"
                                    />
                                </label>
                                <label className="text-sm font-bold text-slate-700">
                                    Maximum active files per user
                                    <input
                                        type="number"
                                        min="1"
                                        value={policy.maxActiveFiles}
                                        onChange={(event) =>
                                            setPolicy({ ...policy, maxActiveFiles: Number(event.target.value) })
                                        }
                                        className="mt-1 w-full"
                                    />
                                </label>
                            </div>
                            <section className="mt-4" aria-labelledby="allowed-mime-types-heading">
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h3
                                            id="allowed-mime-types-heading"
                                            className="text-sm font-extrabold text-slate-800"
                                        >
                                            Allowed MIME types by category
                                        </h3>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Edit the JSON policy directly. Each category maps to an array of MIME types.
                                        </p>
                                    </div>
                                    <span
                                        className={`rounded px-2 py-1 text-xs font-bold ${allowedMimeTypesError ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'}`}
                                    >
                                        {allowedMimeTypesError ? 'Fix JSON errors' : 'Valid JSON'}
                                    </span>
                                </div>
                                <div className="mt-3 overflow-hidden rounded border border-slate-300 bg-white shadow-sm">
                                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                                        <span>✓ JSON policy</span>
                                        <span className="font-mono text-[11px] text-slate-500">application/json</span>
                                    </div>
                                    <div className="grid h-96 grid-cols-[3rem_minmax(0,1fr)] overflow-hidden bg-white font-mono text-xs leading-6">
                                        <pre
                                            aria-hidden="true"
                                            className="m-0 select-none border-r border-slate-200 bg-slate-50 py-3 pr-3 text-right text-slate-400"
                                        >
                                            {allowedMimeTypesJson
                                                .split('\n')
                                                .map((_, index) => `${index + 1}`)
                                                .join('\n')}
                                        </pre>
                                        <div className="relative h-96 min-w-0">
                                            <pre
                                                ref={jsonHighlight}
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre px-4 py-3 text-slate-800"
                                            >
                                                {highlightJson(allowedMimeTypesJson)}
                                            </pre>
                                            <textarea
                                                value={allowedMimeTypesJson}
                                                onChange={(event) => updateAllowedMimeTypes(event.target.value)}
                                                onScroll={(event) => {
                                                    if (!jsonHighlight.current) return;
                                                    jsonHighlight.current.scrollTop = event.currentTarget.scrollTop;
                                                    jsonHighlight.current.scrollLeft = event.currentTarget.scrollLeft;
                                                }}
                                                aria-invalid={Boolean(allowedMimeTypesError)}
                                                aria-describedby="allowed-mime-types-help allowed-mime-types-error"
                                                spellCheck="false"
                                                wrap="off"
                                                className="relative z-10 h-full min-h-0 w-full resize-none overflow-auto border-0 bg-transparent px-4 py-3 font-mono text-xs leading-6 text-transparent caret-slate-950 selection:bg-teal-100 focus:ring-0"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <p id="allowed-mime-types-help" className="mt-2 text-xs text-slate-500">
                                    The server still verifies file signatures, extensions, and its safety denylist.
                                </p>
                                {allowedMimeTypesError && (
                                    <p
                                        id="allowed-mime-types-error"
                                        className="mt-1 text-xs font-semibold text-rose-700"
                                    >
                                        {allowedMimeTypesError}
                                    </p>
                                )}
                            </section>
                            <button
                                type="button"
                                disabled={savingPolicy || !persistent || Boolean(allowedMimeTypesError)}
                                onClick={() => void savePolicy()}
                                className="mt-4 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {savingPolicy ? 'Saving policy…' : 'Save upload policy'}
                            </button>
                            {!persistent && (
                                <p className="mt-2 text-xs text-amber-800">
                                    Set a writable persistent <code>UPLOAD_POLICY_PATH</code> before policy changes can
                                    be saved.
                                </p>
                            )}
                        </section>
                    )}
                </TabbedPanel>
            )}
            {scope === 'root' ? (
                <>
                    <TabbedPanel id="root-file-manager" value="files" selectedValue={rootTab} className="mt-6">
                        <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                            <FileTable
                                scope={scope}
                                files={files}
                                loading={loading}
                                onDownload={download}
                                onRemove={setRemoving}
                                onShare={openSharing}
                                onBulkRemove={requestRemoveMany}
                            />
                        </section>
                    </TabbedPanel>
                    <TabbedPanel id="root-file-manager" value="shared" selectedValue={rootTab} className="mt-6">
                        <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                            <FileTable
                                scope={scope}
                                files={files}
                                loading={loading}
                                title="Shared files"
                                description="Files with explicit download access granted by you or another user."
                                onDownload={download}
                                onRemove={setRemoving}
                                onShare={openSharing}
                                onBulkRemove={requestRemoveMany}
                            />
                        </section>
                    </TabbedPanel>
                    <TabbedPanel id="root-file-manager" value="deleted" selectedValue={rootTab} className="mt-6">
                        <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                            <FileTable
                                scope={scope}
                                mode="deleted"
                                files={files}
                                loading={loading}
                                onDownload={setDeletedDownload}
                                onRemove={setRemoving}
                                onShare={openSharing}
                                onBulkRemove={requestRemoveMany}
                                onRestore={setRestoring}
                                onHardRemove={setHardDeleting}
                            />
                        </section>
                    </TabbedPanel>
                </>
            ) : (
                <>
                    <TabbedPanel
                        id="facility-file-manager"
                        value="your-files"
                        selectedValue={facilityTab}
                        className="mt-6"
                    >
                        <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                            <FileTable
                                scope={scope}
                                files={files}
                                loading={loading}
                                title="My files"
                                onDownload={download}
                                onRemove={setRemoving}
                                onShare={openSharing}
                                onBulkRemove={requestRemoveMany}
                            />
                        </section>
                    </TabbedPanel>
                    <TabbedPanel id="facility-file-manager" value="shared" selectedValue={facilityTab} className="mt-6">
                        <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                            <FileTable
                                scope={scope}
                                files={files}
                                loading={loading}
                                title="Shared files"
                                description="Download files shared with you. Files you shared are shown for reference."
                                sharedView
                                onDownload={download}
                                onRemove={setRemoving}
                                onShare={openSharing}
                                onBulkRemove={requestRemoveMany}
                            />
                        </section>
                    </TabbedPanel>
                </>
            )}
            <TabbedPanel
                id={scope === 'root' ? 'root-file-manager' : 'facility-file-manager'}
                value="upload"
                selectedValue={scope === 'root' ? rootTab : facilityTab}
                className="mt-6"
            >
                <section className="rounded border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="space-y-5">
                        {uploadError && <Notice tone="danger">{uploadError}</Notice>}
                        <div>
                            <p className="font-bold text-slate-900">Choose a file</p>
                            <p className="mt-1 text-sm text-slate-600">
                                Content and file type are verified before storage. New files are private by default.
                            </p>
                        </div>
                        <input
                            ref={input}
                            type="file"
                            multiple
                            onChange={(event) => {
                                if (event.target.files) addFiles(event.target.files);
                                event.target.value = '';
                            }}
                            className="sr-only"
                        />
                        <button
                            type="button"
                            onClick={() => input.current?.click()}
                            onDragEnter={(event) => {
                                event.preventDefault();
                                setIsDragging(true);
                            }}
                            onDragOver={(event) => event.preventDefault()}
                            onDragLeave={() => setIsDragging(false)}
                            onDrop={dropFiles}
                            className={`grid min-h-44 w-full place-items-center rounded-xl border-2 border-dashed p-6 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${isDragging ? 'border-teal-600 bg-teal-50' : 'border-slate-300 bg-slate-50 hover:border-teal-400 hover:bg-teal-50/50'}`}
                        >
                            <span>
                                <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-teal-100 text-teal-800">
                                    <FileActionIcon name="upload" />
                                </span>
                                <span className="block font-bold text-slate-900">Drop files here or choose files</span>
                                <span className="mt-1 block text-sm text-slate-600">
                                    You can add several files at once.
                                </span>
                            </span>
                        </button>
                        {selectedFiles.length > 0 && (
                            <div className="rounded-xl border border-teal-100 bg-teal-50 p-3">
                                <div className="flex items-center justify-between gap-3">
                                    <p className="text-sm font-bold text-teal-950">
                                        {selectedFiles.length}{' '}
                                        {selectedFiles.length === 1 ? 'file ready' : 'files ready'}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedFiles([])}
                                        className="text-xs font-bold text-teal-800 underline underline-offset-2"
                                    >
                                        Clear all
                                    </button>
                                </div>
                                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-sm text-teal-900">
                                    {selectedFiles.map((file) => (
                                        <li
                                            key={`${file.name}:${file.size}:${file.lastModified}`}
                                            className="flex justify-between gap-3"
                                        >
                                            <span className="truncate" title={file.name}>
                                                {file.name}
                                            </span>
                                            <span className="shrink-0 text-xs text-teal-800">{bytes(file.size)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                    <div className="mt-5 flex justify-end border-t border-slate-100 pt-5">
                        <button
                            type="button"
                            disabled={!selectedFiles.length || uploading}
                            onClick={() => void upload()}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                            {uploading
                                ? 'Uploading…'
                                : `Upload ${selectedFiles.length || ''} file${selectedFiles.length === 1 ? '' : 's'}`}
                        </button>
                    </div>
                </section>
            </TabbedPanel>
            {sharing && (
                <Modal
                    title="Manage download access"
                    onClose={() => setSharing(null)}
                    size="xl"
                    isSubmitting={sharingBusy}
                    bodyScrollable={false}
                    panelClassName="h-[90dvh]"
                    headerPrefix={
                        <span
                            aria-hidden="true"
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-100 text-teal-800"
                        >
                            <FileActionIcon name="share" />
                        </span>
                    }
                >
                    <div className="flex min-h-0 flex-1 flex-col" aria-busy={sharingBusy}>
                        <div className="shrink-0 space-y-4 px-5 pt-5 sm:px-7 sm:pt-6">
                            <section className="overflow-hidden rounded-xl border border-teal-100 bg-white shadow-sm">
                                <div className="flex items-start gap-4 bg-gradient-to-r from-teal-50 via-white to-white p-4 sm:p-5">
                                    <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-teal-100 bg-white text-teal-800 shadow-sm">
                                        <FileTypeIcon file={sharing} />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <StatusChip tone="info">Private file</StatusChip>
                                            <span className="text-xs font-semibold text-slate-500">
                                                {sharing.mimeType} · {bytes(sharing.sizeBytes)}
                                            </span>
                                        </div>
                                        <p
                                            className="mt-2 truncate text-base font-extrabold text-slate-900"
                                            title={sharing.originalFilename}
                                        >
                                            {sharing.originalFilename}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-600">
                                            You control who can download this file. Access changes take effect
                                            immediately.
                                        </p>
                                    </div>
                                </div>
                            </section>
                            {sharingError && <Notice tone="danger">{sharingError}</Notice>}
                        </div>
                        <TabbedUi
                            id="file-access"
                            label="File access"
                            items={[
                                { value: 'people', label: 'People with access' },
                                { value: 'share', label: 'Share access' },
                                { value: 'network', label: 'Network users' },
                            ]}
                            value={fileAccessTab}
                            onChange={setFileAccessTab}
                            className="mt-5 shrink-0 px-5 sm:px-7"
                        />
                        <div className="min-h-0 flex-1">
                            <TabbedPanel
                                id="file-access"
                                value="people"
                                selectedValue={fileAccessTab}
                                className="h-full overflow-y-auto overscroll-contain p-5 sm:p-7"
                            >
                                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
                                        <div>
                                            <h3 className="font-extrabold text-slate-900">People with access</h3>
                                            <p className="mt-0.5 text-xs text-slate-500">
                                                They can download this file now.
                                            </p>
                                        </div>
                                        <StatusChip tone={permissions.length ? 'success' : 'info'}>
                                            {permissions.length} {permissions.length === 1 ? 'person' : 'people'}
                                        </StatusChip>
                                    </div>
                                    {permissions.length === 0 ? (
                                        <div className="p-5 text-sm text-slate-600">
                                            No one else can download this file yet.
                                        </div>
                                    ) : (
                                        <ul className="divide-y divide-slate-100">
                                            {permissions.map((permission) => (
                                                <li
                                                    key={permission.userId}
                                                    className="flex items-center justify-between gap-3 px-4 py-3"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-bold text-slate-800">
                                                            {permission.displayName}
                                                        </p>
                                                        <EmailAddress email={permission.email} />
                                                    </div>
                                                    <IconActionButton
                                                        icon="×"
                                                        label={`Remove download access for ${permission.displayName}`}
                                                        danger
                                                        disabled={sharingBusy}
                                                        onClick={() => void revoke(permission.userId)}
                                                    />
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            </TabbedPanel>
                            <TabbedPanel
                                id="file-access"
                                value="share"
                                selectedValue={fileAccessTab}
                                className="h-full overflow-y-auto overscroll-contain p-5 sm:p-7"
                            >
                                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                    <h3 className="font-extrabold text-slate-900">Search and share access</h3>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Search active users, select one or more people, then grant download access.
                                    </p>
                                    <div className="mt-4">
                                        <ReactTags
                                            tags={selectedRecipients.map(recipientTag)}
                                            suggestions={searchableRecipients}
                                            separators={[SEPARATORS.ENTER, SEPARATORS.TAB]}
                                            placeholder="Search active users"
                                            inputValue={networkQuery}
                                            handleInputChange={(value) => void searchNetworkRecipients(value)}
                                            handleAddition={(tag) => {
                                                const recipient = networkRecipients.find(
                                                    (person) => String(person.id) === tag.id,
                                                );
                                                if (recipient) {
                                                    setSelectedRecipients((rows) => [...rows, recipient]);
                                                    setNetworkQuery('');
                                                    setNetworkRecipients([]);
                                                }
                                            }}
                                            handleDelete={(index) =>
                                                setSelectedRecipients((rows) =>
                                                    rows.filter((_, rowIndex) => rowIndex !== index),
                                                )
                                            }
                                            allowDragDrop={false}
                                            allowAdditionFromPaste={false}
                                            allowDeleteFromEmptyInput={false}
                                            inputFieldPosition="bottom"
                                            minQueryLength={0}
                                            ariaAttrs={{ clearAllLabel: 'Clear selected recipients' }}
                                            classNames={{
                                                tags: 'relative flex min-h-11 flex-wrap items-center gap-2 rounded border border-slate-300 px-2 py-1',
                                                tagInput: 'relative min-w-48 flex-1',
                                                tagInputField:
                                                    'w-full border-0 bg-transparent px-1 py-1 text-sm focus:outline-none focus:ring-0',
                                                selected: 'contents',
                                                tag: 'inline-flex items-center rounded bg-teal-50 px-2 py-1 text-xs font-bold text-teal-900',
                                                remove: 'ml-1 text-teal-800 hover:text-teal-950 focus:outline-none',
                                                suggestions:
                                                    'absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded border border-slate-200 bg-white shadow-lg',
                                                activeSuggestion: 'bg-teal-50',
                                            }}
                                            renderSuggestion={(tag) => (
                                                <div className="px-3 py-2 text-left">
                                                    <p className="text-sm font-bold text-slate-800">{tag.text}</p>
                                                    <EmailAddress email={tag.email} />
                                                </div>
                                            )}
                                        />
                                    </div>
                                    {selectedRecipients.length > 0 && (
                                        <button
                                            type="button"
                                            disabled={sharingBusy}
                                            onClick={() =>
                                                void Promise.all(
                                                    selectedRecipients.map((recipient) => grant(recipient.id)),
                                                )
                                            }
                                            className="mt-4 rounded bg-teal-700 px-3 py-2 text-xs font-extrabold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            Allow Access
                                        </button>
                                    )}
                                </section>
                            </TabbedPanel>
                            <TabbedPanel
                                id="file-access"
                                value="network"
                                selectedValue={fileAccessTab}
                                className="h-full overflow-y-auto overscroll-contain p-5 sm:p-7"
                            >
                                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                    <div className="border-b border-slate-100 px-4 py-3.5">
                                        <h3 className="font-extrabold text-slate-900">Network users</h3>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            {scope === 'root'
                                                ? 'Any active network user can receive access.'
                                                : 'Choose an active member or a patient with care at this facility.'}
                                        </p>
                                    </div>
                                    {scope === 'facility' && (
                                        <TabbedUi
                                            id="facility-file-recipients"
                                            label="Facility recipient role"
                                            items={facilityRecipientTabs}
                                            value={recipientTab}
                                            onChange={setRecipientTab}
                                            variant="surface"
                                            className="border-b-0 px-3 pt-3"
                                        />
                                    )}
                                    <ul className="divide-y divide-slate-100">
                                        {visibleRecipients.map((recipient) => (
                                            <li
                                                key={recipient.id}
                                                className="flex items-center justify-between gap-3 px-4 py-3"
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="truncate text-sm font-bold text-slate-800">
                                                            {recipient.displayName}
                                                        </p>
                                                        {recipient.role && (
                                                            <StatusChip tone="info">{recipient.role}</StatusChip>
                                                        )}
                                                    </div>
                                                    <EmailAddress email={recipient.email} />
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={sharingBusy}
                                                    onClick={() => void grant(recipient.id)}
                                                    className="shrink-0 rounded bg-teal-700 px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    Allow
                                                </button>
                                            </li>
                                        ))}
                                        {visibleRecipients.length === 0 && (
                                            <li className="p-5 text-sm text-slate-600">
                                                No additional{' '}
                                                {scope === 'facility' && recipientTab !== 'all'
                                                    ? recipientTab
                                                    : 'active users'}{' '}
                                                are available.
                                            </li>
                                        )}
                                    </ul>
                                </section>
                            </TabbedPanel>
                        </div>
                    </div>
                </Modal>
            )}
            <ConfirmDialog
                isOpen={!!removing}
                title="Delete this file?"
                description={`${removing?.originalFilename ?? 'This file'} will be moved to Deleted Files. It will no longer be available to regular users, but support can restore or permanently remove it.`}
                confirmLabel="Move to Deleted Files"
                confirmDisabled={fileActionBusy}
                onConfirm={() => void remove()}
                onCancel={() => setRemoving(null)}
            />
            <ConfirmDialog
                isOpen={!!bulkRemoving}
                title="Delete selected files?"
                description={`${bulkRemoving?.length ?? 0} selected files will be moved to Deleted Files and hidden from regular users. Support can restore or permanently remove them later.`}
                confirmLabel="Move selected files"
                confirmDisabled={fileActionBusy}
                onConfirm={() => void removeMany()}
                onCancel={() => setBulkRemoving(null)}
            />
            <ConfirmDialog
                isOpen={!!restoring}
                title="Restore this file?"
                description={`${restoring?.originalFilename ?? 'This file'} will return to active managed files and become available to its authorized users again.`}
                confirmLabel="Restore file"
                tone="success"
                icon="↺"
                confirmDisabled={fileActionBusy}
                onConfirm={() => void restore()}
                onCancel={() => setRestoring(null)}
            />
            <ConfirmDialog
                isOpen={!!hardDeleting}
                title="Permanently delete this file?"
                description={`${hardDeleting?.originalFilename ?? 'This file'} and its stored content will be permanently removed. This action cannot be undone.`}
                confirmLabel="Permanently delete"
                confirmDisabled={fileActionBusy}
                onConfirm={() => void hardRemove()}
                onCancel={() => setHardDeleting(null)}
            />
            <ConfirmDialog
                isOpen={!!deletedDownload}
                title="Download deleted file?"
                description={`Download ${deletedDownload?.originalFilename ?? 'this deleted file'} for review? This does not restore it.`}
                confirmLabel="Download for review"
                tone="warning"
                icon="↓"
                confirmDisabled={fileActionBusy}
                onConfirm={() => void downloadDeleted()}
                onCancel={() => setDeletedDownload(null)}
            />
        </main>
    );
}

function FileTypeIcon({ file }: { file: ManagedFile }) {
    const extension = file.originalFilename.split('.').pop()?.toLowerCase() ?? '';
    const { label, Icon } = getFileTypeIcon(file.mimeType, extension);
    return (
        <span
            aria-label={`${label} file`}
            title={`${label} file`}
            className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800 ring-1 ring-teal-100"
        >
            <Icon aria-hidden="true" className="size-5" stroke={1.8} />
        </span>
    );
}

function getFileTypeIcon(mimeType: string, extension: string): { label: string; Icon: TablerIcon } {
    if (mimeType.startsWith('image/')) {
        return { label: 'Image', Icon: IconPhoto };
    }
    if (mimeType === 'application/pdf' || extension === 'pdf') {
        return {
            label: 'PDF document',
            Icon: IconFileTypePdf,
        };
    }
    if (mimeType.includes('word') || ['doc', 'docx', 'odt', 'rtf'].includes(extension)) {
        return {
            label: 'Document',
            Icon: IconFileWord,
        };
    }
    if (
        mimeType.includes('spreadsheet') ||
        mimeType.includes('excel') ||
        ['csv', 'xls', 'xlsx', 'ods'].includes(extension)
    ) {
        return {
            label: 'Spreadsheet',
            Icon: IconFileSpreadsheet,
        };
    }
    if (mimeType.includes('presentation') || ['ppt', 'pptx', 'odp'].includes(extension)) {
        return {
            label: 'Presentation',
            Icon: IconFileTypePpt,
        };
    }
    if (mimeType.startsWith('audio/')) {
        return {
            label: 'Audio',
            Icon: IconFileMusic,
        };
    }
    if (mimeType.startsWith('video/')) {
        return {
            label: 'Video',
            Icon: IconMovie,
        };
    }
    if (
        mimeType.includes('zip') ||
        mimeType.includes('compressed') ||
        ['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)
    ) {
        return {
            label: 'Archive',
            Icon: IconFileZip,
        };
    }
    return {
        label: 'File',
        Icon: IconFile,
    };
}

function FileTable({
    scope,
    files,
    loading,
    onDownload,
    onRemove,
    onShare,
    onBulkRemove,
    mode = 'active',
    title,
    description,
    sharedView = false,
    onRestore,
    onHardRemove,
}: {
    scope: Scope;
    files: ManagedFile[];
    loading: boolean;
    onDownload: (file: ManagedFile) => void;
    onRemove: (file: ManagedFile) => void;
    onShare: (file: ManagedFile) => Promise<void>;
    onBulkRemove: (files: ManagedFile[]) => void;
    mode?: 'active' | 'deleted';
    title?: string;
    description?: string;
    sharedView?: boolean;
    onRestore?: (file: ManagedFile) => void;
    onHardRemove?: (file: ManagedFile) => void;
}) {
    const [selected, setSelected] = useState<string[]>([]);
    const removable =
        mode === 'active' && !sharedView
            ? scope === 'root'
                ? files
                : files.filter((file) => file.isOwner !== false)
            : [];
    const toggle = (id: string) =>
        setSelected((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));
    return (
        <>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                    <h2 className="font-extrabold text-teal-950">
                        {title ??
                            (mode === 'deleted'
                                ? 'Deleted files'
                                : scope === 'root'
                                  ? 'All managed files'
                                  : 'My files')}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                        {description ?? `${files.length} file${files.length === 1 ? '' : 's'} shown`}
                    </p>
                </div>
                {mode === 'active' && selected.length > 0 && (
                    <button
                        type="button"
                        onClick={() => void onBulkRemove(files.filter((file) => selected.includes(file.id)))}
                        className="inline-flex items-center gap-2 rounded border border-red-700 bg-red-700 px-3 py-2 text-xs font-extrabold text-white hover:border-red-800 hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                    >
                        <FileActionIcon name="trash" />
                        Delete selected ({selected.length})
                    </button>
                )}
            </div>
            {!loading && files.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-600">No managed files yet.</div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[48rem] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                            <tr>
                                <th className="px-5 py-3">
                                    {removable.length > 1 && (
                                        <input
                                            type="checkbox"
                                            checked={removable.every((file) => selected.includes(file.id))}
                                            onChange={(event) =>
                                                setSelected(
                                                    event.target.checked ? removable.map((file) => file.id) : [],
                                                )
                                            }
                                            aria-label="Select all deletable files"
                                        />
                                    )}
                                </th>
                                <th className="px-5 py-3">File</th>
                                <th className="px-5 py-3">Type & size</th>
                                {scope === 'root' && <th className="px-5 py-3">Owner ID</th>}
                                <th className="px-5 py-3">{mode === 'deleted' ? 'Deleted' : 'Uploaded'}</th>
                                <th className="px-5 py-3">
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {loading ? (
                                <TableSkeletonRows columns={scope === 'root' ? 6 : 5} />
                            ) : (
                                files.map((file) => (
                                    <tr
                                        key={file.id}
                                        className="border-t border-slate-100 transition-colors hover:bg-slate-50/80"
                                    >
                                        <td className="px-5 py-4">
                                            {mode === 'active' &&
                                                !sharedView &&
                                                (scope === 'root' || file.isOwner !== false) && (
                                                    <input
                                                        type="checkbox"
                                                        checked={selected.includes(file.id)}
                                                        onChange={() => toggle(file.id)}
                                                        aria-label={`Select ${file.originalFilename}`}
                                                    />
                                                )}
                                        </td>
                                        <td className="max-w-64 px-5 py-4 font-bold text-teal-950">
                                            <div className="flex items-center gap-3">
                                                <FileTypeIcon file={file} />
                                                <div className="min-w-0">
                                                    <span className="block truncate" title={file.originalFilename}>
                                                        {file.originalFilename}
                                                    </span>
                                                    {file.sharedDirection && (
                                                        <span
                                                            className={`mt-1 inline-flex rounded px-1.5 py-0.5 text-[11px] font-bold ${file.sharedDirection === 'shared-by-you' ? 'bg-teal-50 text-teal-800' : 'bg-sky-50 text-sky-800'}`}
                                                        >
                                                            {file.sharedDirection === 'shared-by-you'
                                                                ? 'You shared this'
                                                                : 'Shared with you'}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-slate-600">
                                            {file.mimeType}
                                            <br />
                                            <span className="text-xs">{bytes(file.sizeBytes)}</span>
                                        </td>
                                        {scope === 'root' && (
                                            <td className="px-5 py-4 text-slate-600">{file.uploadedByUserId ?? '—'}</td>
                                        )}
                                        <td className="px-5 py-4 text-slate-600">
                                            {mode === 'deleted' && file.deletedAt
                                                ? date(file.deletedAt)
                                                : date(file.uploadedAt)}
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-1">
                                                {(!sharedView || file.sharedDirection === 'shared-with-you') && (
                                                    <FileActionButton
                                                        label={`Download ${file.originalFilename}`}
                                                        icon="download"
                                                        tone="teal"
                                                        onClick={() => void onDownload(file)}
                                                    />
                                                )}
                                                {mode === 'active' &&
                                                    !sharedView &&
                                                    (scope === 'root' || file.isOwner !== false) && (
                                                        <FileActionButton
                                                            label={`Manage access for ${file.originalFilename}`}
                                                            icon="share"
                                                            onClick={() => void onShare(file)}
                                                        />
                                                    )}
                                                {mode === 'deleted' && (
                                                    <>
                                                        <FileActionButton
                                                            label={`Restore ${file.originalFilename}`}
                                                            icon="restore"
                                                            tone="success"
                                                            onClick={() => onRestore?.(file)}
                                                        />
                                                        <FileActionButton
                                                            label={`Permanently delete ${file.originalFilename}`}
                                                            icon="delete-forever"
                                                            tone="danger"
                                                            onClick={() => onHardRemove?.(file)}
                                                        />
                                                    </>
                                                )}
                                                {mode === 'active' &&
                                                    !sharedView &&
                                                    (scope === 'root' || file.isOwner !== false) && (
                                                        <FileActionButton
                                                            label={`Move ${file.originalFilename} to Deleted Files`}
                                                            icon="trash"
                                                            tone="danger"
                                                            onClick={() => onRemove(file)}
                                                        />
                                                    )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
}

type FileActionIconName = 'download' | 'share' | 'trash' | 'restore' | 'delete-forever' | 'upload';

function FileActionIcon({ name }: { name: FileActionIconName }) {
    const icons: Record<FileActionIconName, TablerIcon> = {
        download: IconDownload,
        share: IconShare,
        trash: IconTrash,
        restore: IconRestore,
        'delete-forever': IconTrashX,
        upload: IconUpload,
    };
    const Icon = icons[name];
    return <Icon aria-hidden="true" className="size-4 shrink-0" stroke={1.8} />;
}

function FileActionButton({
    label,
    icon,
    tone = 'slate',
    onClick,
}: {
    label: string;
    icon: FileActionIconName;
    tone?: 'slate' | 'teal' | 'success' | 'danger';
    onClick: () => void;
}) {
    const toneClasses = {
        slate: 'border-slate-700 bg-slate-700 text-white hover:border-slate-800 hover:bg-slate-800 focus-visible:outline-slate-600',
        teal: 'border-teal-700 bg-teal-700 text-white hover:border-teal-800 hover:bg-teal-800 focus-visible:outline-teal-700',
        success:
            'border-emerald-700 bg-emerald-700 text-white hover:border-emerald-800 hover:bg-emerald-800 focus-visible:outline-emerald-700',
        danger: 'border-red-700 bg-red-700 text-white hover:border-red-800 hover:bg-red-800 focus-visible:outline-red-700',
    };
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={onClick}
            className={`inline-grid size-9 place-items-center rounded border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${toneClasses[tone]}`}
        >
            <FileActionIcon name={icon} />
        </button>
    );
}
