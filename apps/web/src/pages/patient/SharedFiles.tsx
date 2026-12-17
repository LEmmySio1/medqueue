import { useEffect, useMemo, useState } from 'react';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import {
    IconDownload,
    IconFile,
    IconFileSpreadsheet,
    IconFileTypePdf,
    IconFileWord,
    IconLock,
    IconPhoto,
    IconSearch,
    IconX,
} from '@tabler/icons-react';
import { downloadManagedFile, request, session } from '../../api.ts';
import { formatDisplayInstantDateTime } from '../../utils/dateTime.ts';
import { LoadingState, Notice } from '../../shared/components';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout.tsx';

type SharedFile = {
    id: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
};

const size = (value: number) =>
    value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;

function filePresentation(file: SharedFile) {
    const extension = file.originalFilename.split('.').pop()?.toLowerCase() ?? '';

    if (file.mimeType.startsWith('image/'))
        return { label: 'Image', Icon: IconPhoto, className: 'bg-violet-50 text-violet-700 ring-violet-100' };
    if (file.mimeType === 'application/pdf' || extension === 'pdf') {
        return { label: 'PDF', Icon: IconFileTypePdf, className: 'bg-rose-50 text-rose-700 ring-rose-100' };
    }
    if (file.mimeType.includes('word') || ['doc', 'docx', 'odt', 'rtf'].includes(extension)) {
        return { label: 'Document', Icon: IconFileWord, className: 'bg-sky-50 text-sky-700 ring-sky-100' };
    }
    if (
        file.mimeType.includes('spreadsheet') ||
        file.mimeType.includes('excel') ||
        ['csv', 'xls', 'xlsx', 'ods'].includes(extension)
    ) {
        return {
            label: 'Spreadsheet',
            Icon: IconFileSpreadsheet,
            className: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
        };
    }
    return { label: 'File', Icon: IconFile, className: 'bg-teal-50 text-teal-700 ring-teal-100' };
}

/** Lists only files explicitly shared with the signed-in patient; this portal never uploads files. */
export default function SharedFiles() {
    const current = session();
    const [files, setFiles] = useState<SharedFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState<string | null>(null);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));

    const visibleFiles = useMemo(() => {
        const term = query.trim().toLocaleLowerCase();
        return term
            ? files.filter((file) => `${file.originalFilename} ${file.mimeType}`.toLocaleLowerCase().includes(term))
            : files;
    }, [files, query]);

    useEffect(() => {
        if (!current?.token) return;
        void request<{ data: SharedFile[] }>('/files', { token: current.token })
            .then(({ data }) => setFiles(data))
            .catch((error) => setNotice(error instanceof Error ? error.message : 'Shared files could not be loaded.'))
            .finally(() => setLoading(false));
    }, [current?.token, refreshKey]);

    const download = async (file: SharedFile) => {
        if (!current?.token) return;
        try {
            setDownloadingId(file.id);
            const blob = await downloadManagedFile(file.id, current.token);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = file.originalFilename;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'The file could not be downloaded.');
        } finally {
            setDownloadingId(null);
        }
    };

    return (
        <PatientDashboardLayout>
            <div className="w-full">
                <section className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-cyan-50 shadow-sm">
                    <div className="flex flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
                        <div className="max-w-2xl">
                            <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-teal-700">
                                Patient resources
                            </p>
                            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                                Care documents
                            </h1>
                            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                                Review the documents your care team has securely shared with you. This space is
                                read-only—your files stay private.
                            </p>
                        </div>
                        {!loading && files.length > 0 && (
                            <div className="inline-flex w-fit items-center gap-3 rounded-xl border border-teal-100 bg-white/90 px-4 py-3 shadow-sm">
                                <span className="grid size-9 place-items-center rounded-lg bg-teal-700 text-sm font-extrabold text-white">
                                    {files.length}
                                </span>
                                <span className="text-sm font-bold text-slate-700">
                                    {files.length === 1 ? 'document ready' : 'documents ready'}
                                </span>
                            </div>
                        )}
                    </div>
                </section>
                {notice && (
                    <Notice tone="danger" onClose={() => setNotice(null)}>
                        {notice}
                    </Notice>
                )}
                <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {loading ? (
                        <div className="p-10">
                            <LoadingState label="Loading shared files" />
                        </div>
                    ) : files.length === 0 ? (
                        <div className="mx-auto flex max-w-md flex-col items-center px-6 py-14 text-center">
                            <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                                <IconFile aria-hidden="true" className="size-7" stroke={1.7} />
                            </span>
                            <h2 className="mt-5 text-lg font-extrabold text-slate-900">No shared documents yet</h2>
                            <p className="mt-2 text-sm leading-6 text-slate-600">
                                When your care team sends a document, it will appear here for you to download securely.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs font-bold uppercase tracking-[.14em] text-slate-500 sm:px-6">
                                <IconLock aria-hidden="true" className="size-4 text-teal-700" stroke={1.8} />
                                Private documents shared with your account
                            </div>
                            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                                <label htmlFor="shared-file-search" className="sr-only">
                                    Search shared documents
                                </label>
                                <div className="relative">
                                    <IconSearch
                                        aria-hidden="true"
                                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                                        stroke={2}
                                    />
                                    <input
                                        id="shared-file-search"
                                        type="search"
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                        placeholder="Search documents by name or type"
                                        className="w-full rounded-xl border-slate-200 py-2.5 pl-10 pr-10 text-sm shadow-sm"
                                    />
                                    {query && (
                                        <button
                                            type="button"
                                            onClick={() => setQuery('')}
                                            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                            aria-label="Clear document search"
                                        >
                                            <IconX aria-hidden="true" className="size-4" stroke={2} />
                                        </button>
                                    )}
                                </div>
                            </div>
                            <ul className="divide-y divide-slate-100">
                                {visibleFiles.map((file) => (
                                    <FileRow
                                        key={file.id}
                                        file={file}
                                        downloading={downloadingId === file.id}
                                        onDownload={download}
                                    />
                                ))}
                            </ul>
                            {visibleFiles.length === 0 && (
                                <p role="status" className="px-6 py-10 text-center text-sm text-slate-600">
                                    No shared documents match “{query}”. Try a different name or file type.
                                </p>
                            )}
                        </>
                    )}
                </section>
            </div>
        </PatientDashboardLayout>
    );
}

function FileRow({
    file,
    downloading,
    onDownload,
}: {
    file: SharedFile;
    downloading: boolean;
    onDownload: (file: SharedFile) => Promise<void>;
}) {
    const { label, Icon, className } = filePresentation(file);

    return (
        <li className="group flex flex-col gap-4 px-5 py-5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex min-w-0 items-start gap-4">
                <span
                    className={`grid size-11 shrink-0 place-items-center rounded-xl ring-1 ${className}`}
                    title={`${label} file`}
                >
                    <Icon aria-hidden="true" className="size-5" stroke={1.8} />
                </span>
                <div className="min-w-0 pt-0.5">
                    <p className="truncate font-bold text-slate-900" title={file.originalFilename}>
                        {file.originalFilename}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                        {label} <span aria-hidden="true">·</span> {size(file.sizeBytes)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        Shared {formatDisplayInstantDateTime(file.uploadedAt)}
                    </p>
                </div>
            </div>
            <button
                type="button"
                onClick={() => void onDownload(file)}
                disabled={downloading}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70"
            >
                <IconDownload aria-hidden="true" className="size-4" stroke={2} />
                {downloading ? 'Preparing…' : 'Download'}
            </button>
        </li>
    );
}
