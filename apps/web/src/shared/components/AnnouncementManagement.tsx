import { announcementAssetDisplayUrl, announcementPlainText } from '../../utils/sanitizeAnnouncementHtml.ts';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Color from '@tiptap/extension-color';
import FontFamily from '@tiptap/extension-font-family';
import Highlight from '@tiptap/extension-highlight';
import { Table } from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import TextAlign from '@tiptap/extension-text-align';
import { FontSize, TextStyle } from '@tiptap/extension-text-style';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
    IconBold,
    IconH2,
    IconItalic,
    IconLink,
    IconList,
    IconListNumbers,
    IconPlus,
    IconPhoto,
    IconQuote,
    IconTextSize,
    type Icon as TablerIcon,
} from '@tabler/icons-react';
import { Link as RouterLink } from 'react-router-dom';
import { request, session, uploadAnnouncementAsset } from '../../api.ts';
import { formatDisplayInstantDateTime } from '../../utils/dateTime.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import Modal from './Modal.tsx';
import { Notice } from './Notice.tsx';
import {
    AnnouncementCard,
    AnnouncementScopeBadge,
    type Announcement,
    AnnouncementTypeIcon,
} from './AnnouncementCard.tsx';
import SearchableDropdown from './SearchableDropdown.tsx';
import { TabbedPanel, TabbedUi } from './TabbedUi.tsx';

type AnnouncementType = { id: number; code: Announcement['type']; name: string; description: string; icon: string };
type Facility = { id: number; name: string };
type Draft = {
    id?: number;
    announcementTypeId: string;
    facilityId: string;
    title: string;
    htmlContent: string;
    publishAt: string;
};
const blankDraft = (facilityId = ''): Draft => ({
    announcementTypeId: '',
    facilityId,
    title: '',
    htmlContent: '<p></p>',
    publishAt: '',
});
const toLocalInput = (value: string) => new Date(value).toISOString().slice(0, 16);

function AnnouncementFeedColumn({
    title,
    description,
    announcements,
    token,
    detailHref,
    actions,
    presentation = 'cards',
    groupByFacility = false,
    headerAction,
    seamless = false,
}: {
    title: string;
    description: string;
    announcements: Announcement[];
    token: string;
    detailHref: (announcement: Announcement) => string;
    actions?: (announcement: Announcement) => ReactNode;
    presentation?: 'cards' | 'alerts';
    groupByFacility?: boolean;
    headerAction?: ReactNode;
    seamless?: boolean;
}) {
    const [visibleCount, setVisibleCount] = useState(8);
    const loadMoreRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const frame = window.requestAnimationFrame(() => setVisibleCount(8));
        return () => window.cancelAnimationFrame(frame);
    }, [announcements]);
    const visible = announcements.slice(0, visibleCount);
    const hasMore = visibleCount < announcements.length;
    const facilityGroups = visible.reduce<Map<string, Announcement[]>>((groups, announcement) => {
        const label = announcement.facilityName ?? 'Network-wide';
        const group = groups.get(label) ?? [];
        group.push(announcement);
        groups.set(label, group);
        return groups;
    }, new Map());
    useEffect(() => {
        const target = loadMoreRef.current;
        if (!target || !hasMore) return;

        const pageContainer = target.closest<HTMLElement>('.portal-page');
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) setVisibleCount((count) => Math.min(count + 8, announcements.length));
            },
            { root: pageContainer, rootMargin: '96px 0px' },
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [announcements.length, hasMore]);

    return (
        <div className={seamless ? '' : 'rounded-b-xl border border-t-0 border-slate-200 bg-slate-50/70 shadow-sm'}>
            <div className={`${seamless ? 'px-0' : 'bg-white px-5'} border-b border-slate-200 py-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-balance text-lg font-extrabold text-slate-950">{title}</h2>
                    {headerAction}
                </div>
                <p className="mt-1 text-pretty text-sm text-slate-600">{description}</p>
            </div>
            <div className={`${seamless ? 'pt-4' : 'p-4'} space-y-3`} aria-label={`${title} announcements`}>
                {presentation === 'alerts' && groupByFacility
                    ? [...facilityGroups].map(([facilityName, facilityAlerts]) => (
                          <section
                              key={facilityName}
                              aria-label={`${facilityName} portal alerts`}
                              className="space-y-2"
                          >
                              <h3 className="px-1 text-sm font-extrabold text-slate-800">{facilityName}</h3>
                              {facilityAlerts.map((item) => (
                                  <AlertAnnouncementRow
                                      key={item.id}
                                      announcement={item}
                                      detailHref={detailHref(item)}
                                      actions={actions?.(item)}
                                  />
                              ))}
                          </section>
                      ))
                    : visible.map((item) =>
                          presentation === 'cards' ? (
                              <AnnouncementCard
                                  key={item.id}
                                  announcement={item}
                                  token={token}
                                  detailHref={detailHref(item)}
                                  actions={actions?.(item)}
                                  compact={false}
                                  scopeLabelStyle="general"
                              />
                          ) : (
                              <AlertAnnouncementRow
                                  key={item.id}
                                  announcement={item}
                                  detailHref={detailHref(item)}
                                  actions={actions?.(item)}
                              />
                          ),
                      )}
                {!announcements.length && (
                    <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                        No {title.toLowerCase()} for this scope yet.
                    </p>
                )}
                {hasMore && (
                    <div
                        ref={loadMoreRef}
                        className="py-2 text-center text-xs font-semibold text-slate-500"
                        aria-live="polite"
                    >
                        Scroll for more
                    </div>
                )}
            </div>
        </div>
    );
}

function AlertAnnouncementRow({
    announcement,
    detailHref,
    actions,
}: {
    announcement: Announcement;
    detailHref: string;
    actions?: ReactNode;
}) {
    return (
        <div className="rounded border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                    <AnnouncementTypeIcon type={announcement.type} className="size-5 shrink-0" />
                    <div className="min-w-0">
                        <RouterLink
                            to={detailHref}
                            className="block truncate rounded font-bold text-slate-900 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                            {announcement.title}
                        </RouterLink>
                        <p className="text-xs text-slate-500">
                            {announcement.typeName} · {formatDisplayInstantDateTime(announcement.publishedAt)}
                        </p>
                    </div>
                </div>
                <AnnouncementScopeBadge announcement={announcement} />
            </div>
            <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-700">
                {announcementPlainText(announcement.htmlContent)}
            </p>
            {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
        </div>
    );
}

function EditorIcon({ icon: Icon }: { icon: TablerIcon }) {
    return <Icon aria-hidden="true" className="size-4" />;
}

function AnnouncementEditor({
    html,
    onChange,
    onUploadAsset,
    uploadingAsset,
}: {
    html: string;
    onChange: (html: string) => void;
    onUploadAsset: (file: File) => Promise<{ originalFilename: string; mimeType: string; url: string }>;
    uploadingAsset: boolean;
}) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [1, 2, 3] },
            }),
            Link.configure({
                openOnClick: false,
                HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
            }),
            // The stored content keeps the relative upload path; only the editor view loads it from the API origin.
            Image.extend({
                addNodeView() {
                    return ({ node }) => {
                        const dom = document.createElement('img');
                        dom.src = announcementAssetDisplayUrl(String(node.attrs.src ?? ''));
                        dom.alt = String(node.attrs.alt ?? '');
                        return { dom };
                    };
                },
            }).configure({ allowBase64: false }),
            Underline,
            TextStyle,
            FontSize.configure({ types: ['textStyle'] }),
            Color,
            Highlight.configure({ multicolor: true }),
            FontFamily.configure({ types: ['textStyle'] }),
            TextAlign.configure({ types: ['heading', 'paragraph'] }),
            Table.configure({ resizable: false }),
            TableRow,
            TableHeader,
            TableCell,
        ],
        content: html,
        editorProps: {
            attributes: {
                'aria-label': 'Announcement content',
                class: 'tiptap-document min-h-96 px-3 py-2.5 outline-none',
                role: 'textbox',
            },
        },
        onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getHTML()),
    });

    useEffect(() => {
        if (editor && html !== editor.getHTML()) editor.commands.setContent(html, { emitUpdate: false });
    }, [editor, html]);

    const addLink = () => {
        if (!editor) return;
        const value = window.prompt(
            'Enter a full https:// URL or mailto: address.',
            editor.getAttributes('link').href ?? '',
        );
        if (value === null) return;
        if (!value) {
            editor.chain().focus().extendMarkRange('link').unsetLink().run();
            return;
        }
        if (!/^(https?:\/\/|mailto:)/i.test(value)) return;
        editor.chain().focus().extendMarkRange('link').setLink({ href: value }).run();
    };

    const buttonClass =
        'rounded border border-transparent px-2 py-1 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-white hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 aria-pressed:border-teal-300 aria-pressed:bg-teal-50 aria-pressed:text-teal-900 disabled:cursor-not-allowed disabled:opacity-50';
    const control = (label: string, action: () => void, active = false, icon: ReactNode = label) => (
        <button
            type="button"
            className={buttonClass}
            onClick={action}
            aria-label={label}
            aria-pressed={active}
            disabled={!editor}
        >
            {icon}
        </button>
    );
    const uploadAsset = (file: File) => {
        if (!editor) return;
        void onUploadAsset(file).then((asset) => {
            if (asset.mimeType.startsWith('image/')) {
                editor.chain().focus().setImage({ src: asset.url, alt: asset.originalFilename }).run();
                return;
            }
            editor
                .chain()
                .focus()
                .insertContent({
                    type: 'text',
                    text: asset.originalFilename,
                    marks: [
                        {
                            type: 'link',
                            attrs: {
                                href: announcementAssetDisplayUrl(asset.url),
                                target: '_blank',
                                rel: 'noopener noreferrer',
                            },
                        },
                    ],
                })
                .run();
        });
    };

    return (
        <div className="announcement-editor overflow-hidden rounded border border-slate-300 bg-white focus-within:border-teal-700 focus-within:ring-4 focus-within:ring-teal-800/10">
            <div
                className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50/70 p-2"
                role="toolbar"
                aria-label="Announcement formatting"
            >
                {control(
                    'Paragraph',
                    () => editor?.chain().focus().setParagraph().run(),
                    editor?.isActive('paragraph'),
                    <EditorIcon icon={IconTextSize} />,
                )}
                {control(
                    'Heading 2',
                    () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
                    editor?.isActive('heading', { level: 2 }),
                    <EditorIcon icon={IconH2} />,
                )}
                {control(
                    'Heading 1',
                    () => editor?.chain().focus().toggleHeading({ level: 1 }).run(),
                    editor?.isActive('heading', { level: 1 }),
                    'H1',
                )}
                {control(
                    'Heading 3',
                    () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
                    editor?.isActive('heading', { level: 3 }),
                    'H3',
                )}
                {control(
                    'Bold',
                    () => editor?.chain().focus().toggleBold().run(),
                    editor?.isActive('bold'),
                    <EditorIcon icon={IconBold} />,
                )}
                {control(
                    'Italic',
                    () => editor?.chain().focus().toggleItalic().run(),
                    editor?.isActive('italic'),
                    <EditorIcon icon={IconItalic} />,
                )}
                {control(
                    'Underline',
                    () => editor?.chain().focus().toggleUnderline().run(),
                    editor?.isActive('underline'),
                    'U',
                )}
                {control(
                    'Strikethrough',
                    () => editor?.chain().focus().toggleStrike().run(),
                    editor?.isActive('strike'),
                    'S',
                )}
                {control(
                    'Inline code',
                    () => editor?.chain().focus().toggleCode().run(),
                    editor?.isActive('code'),
                    '</>',
                )}
                {control(
                    'Bulleted list',
                    () => editor?.chain().focus().toggleBulletList().run(),
                    editor?.isActive('bulletList'),
                    <EditorIcon icon={IconList} />,
                )}
                {control(
                    'Numbered list',
                    () => editor?.chain().focus().toggleOrderedList().run(),
                    editor?.isActive('orderedList'),
                    <EditorIcon icon={IconListNumbers} />,
                )}
                {control(
                    'Block quote',
                    () => editor?.chain().focus().toggleBlockquote().run(),
                    editor?.isActive('blockquote'),
                    <EditorIcon icon={IconQuote} />,
                )}
                {control('Add or edit link', addLink, editor?.isActive('link'), <EditorIcon icon={IconLink} />)}
                {control(
                    'Insert table',
                    () => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
                    false,
                    'Table',
                )}
                {control('Add table row', () => editor?.chain().focus().addRowAfter().run(), false, '+ row')}
                {control('Add table column', () => editor?.chain().focus().addColumnAfter().run(), false, '+ col')}
                {control('Delete table', () => editor?.chain().focus().deleteTable().run(), false, 'Delete table')}
                <label
                    className={`${buttonClass} inline-flex cursor-pointer items-center`}
                    title="Upload image or attachment"
                >
                    <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.docx,.xlsx,.pptx"
                        className="sr-only"
                        disabled={!editor || uploadingAsset}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (!file || !editor) return;
                            uploadAsset(file);
                        }}
                    />
                    <EditorIcon icon={IconPhoto} />
                    <span className="sr-only">{uploadingAsset ? 'Uploading asset' : 'Upload image or attachment'}</span>
                </label>
                {control('Undo', () => editor?.chain().focus().undo().run(), false, 'Undo')}
                {control('Redo', () => editor?.chain().focus().redo().run(), false, 'Redo')}
                <div className="w-36">
                    <SearchableDropdown
                        options={[
                            { value: '', label: 'Font' },
                            ...['Arial', 'Helvetica', 'Georgia', 'Times New Roman'].map((font) => ({
                                value: font,
                                label: font,
                            })),
                        ]}
                        value={editor?.getAttributes('textStyle').fontFamily ?? ''}
                        onChange={(value) => editor?.chain().focus().setFontFamily(value).run()}
                        placeholder="Font"
                        ariaLabel="Font family"
                        searchPlaceholder="Search fonts"
                        disabled={!editor}
                        triggerClassName="!py-1 !text-xs"
                    />
                </div>
                <div className="w-28">
                    <SearchableDropdown
                        options={[
                            { value: '', label: 'Size' },
                            ...[12, 14, 16, 18, 20, 24].map((size) => ({ value: `${size}px`, label: `${size}px` })),
                        ]}
                        value={editor?.getAttributes('textStyle').fontSize ?? ''}
                        onChange={(value) => editor?.chain().focus().setFontSize(value).run()}
                        placeholder="Size"
                        ariaLabel="Font size"
                        searchPlaceholder="Search sizes"
                        disabled={!editor}
                        triggerClassName="!py-1 !text-xs"
                    />
                </div>
                <label className="sr-only" htmlFor="announcement-text-color">
                    Text color
                </label>
                <input
                    id="announcement-text-color"
                    type="color"
                    aria-label="Text color"
                    className="size-7 rounded border border-slate-300 bg-white p-0.5"
                    disabled={!editor}
                    onChange={(event) => editor?.chain().focus().setColor(event.target.value).run()}
                />
                <label className="sr-only" htmlFor="announcement-background-color">
                    Background color
                </label>
                <input
                    id="announcement-background-color"
                    type="color"
                    aria-label="Background color"
                    className="size-7 rounded border border-slate-300 bg-white p-0.5"
                    disabled={!editor}
                    onChange={(event) => editor?.chain().focus().toggleHighlight({ color: event.target.value }).run()}
                />
                {(['left', 'center', 'right', 'justify'] as const).map((alignment) =>
                    control(
                        `Align ${alignment}`,
                        () => editor?.chain().focus().setTextAlign(alignment).run(),
                        editor?.isActive({ textAlign: alignment }),
                        alignment,
                    ),
                )}
            </div>
            <EditorContent editor={editor} />
        </div>
    );
}

/** Shared admin/root announcement editor. Root may target the network or an individual facility. */
export function AnnouncementManagement({
    scope,
    detailPath = scope === 'root' ? '/root/announcements' : '/announcements',
    activeFacilityOnly = false,
}: {
    scope: 'admin' | 'root';
    /** Browser route used for announcement details; it may differ from the API authorization scope. */
    detailPath?: string;
    /** Keeps a root account in the administrator portal's active facility context. */
    activeFacilityOnly?: boolean;
}) {
    const current = session()!;
    const canManage = current.role === 'admin' || (scope === 'root' && !activeFacilityOnly);
    const [types, setTypes] = useState<AnnouncementType[]>([]);
    const [facilities, setFacilities] = useState<Facility[]>([]);
    const [facilityId, setFacilityId] = useState(
        scope === 'admin' || activeFacilityOnly ? (sessionStorage.getItem('medqueue_active_facility') ?? '') : '',
    );
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [scheduled, setScheduled] = useState<Announcement[]>([]);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState<Announcement | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [uploadingAsset, setUploadingAsset] = useState(false);
    const [activeTab, setActiveTab] = useState<'general' | 'alerts' | 'scheduled'>('general');
    const [loadedAt, setLoadedAt] = useState(Date.now);
    const [alertAgeDays, setAlertAgeDays] = useState('3');

    const token = current.token;
    const base = scope === 'root' ? '/root/announcements' : '/admin/announcements';
    const load = useCallback(
        async (signal?: AbortSignal) => {
            try {
                const queryParameters = new URLSearchParams();
                if (facilityId) queryParameters.set('facilityId', facilityId);
                const query = queryParameters.size ? `?${queryParameters.toString()}` : '';
                const scheduledParameters = new URLSearchParams(queryParameters);
                scheduledParameters.set('scheduled', 'true');
                const [result, upcoming] = await Promise.all([
                    request<{ data: Announcement[] }>(`${base}${query}`, { token, signal }),
                    canManage
                        ? request<{ data: Announcement[] }>(`${base}?${scheduledParameters}`, { token, signal })
                        : undefined,
                ]);
                if (signal?.aborted) return;
                setLoadedAt(Date.now());
                setAnnouncements(result.data);
                setScheduled(upcoming?.data ?? []);
            } catch (caught) {
                if (!signal?.aborted)
                    setError(caught instanceof Error ? caught.message : 'Unable to load announcements.');
            }
        },
        [base, canManage, facilityId, token],
    );
    useEffect(() => {
        void request<{ data: AnnouncementType[] }>('/announcement-types', { token })
            .then((r) => setTypes(r.data))
            .catch(() => setError('Unable to load announcement types.'));
    }, [token]);
    useEffect(() => {
        if (scope !== 'root' || activeFacilityOnly) return;
        void request<{ data: Facility[] }>('/root/announcement-facilities', { token })
            .then((r) => setFacilities(r.data))
            .catch(() => setError('Unable to load facilities.'));
    }, [activeFacilityOnly, scope, token]);
    useEffect(() => {
        const controller = new AbortController();
        const refresh = () => {
            if ((scope === 'root' && !activeFacilityOnly) || facilityId) void load(controller.signal);
            else {
                setAnnouncements([]);
                setScheduled([]);
            }
        };
        const timer = window.setTimeout(refresh, 0);
        const interval = window.setInterval(refresh, 60_000);
        return () => {
            controller.abort();
            window.clearTimeout(timer);
            window.clearInterval(interval);
        };
    }, [activeFacilityOnly, facilityId, load, scope]);
    useEffect(() => {
        if (scope !== 'admin' && !activeFacilityOnly) return;
        const update = () => setFacilityId(sessionStorage.getItem('medqueue_active_facility') ?? '');
        window.addEventListener('medqueue-facility-change', update);
        return () => window.removeEventListener('medqueue-facility-change', update);
    }, [activeFacilityOnly, scope]);

    const closeEditor = () => {
        if (!submitting) setDraft(null);
    };
    const uploadAsset = async (file: File) => {
        setUploadingAsset(true);
        setError('');
        try {
            return (await uploadAnnouncementAsset(file, token)).data;
        } catch (caught) {
            const message = caught instanceof Error ? caught.message : 'Unable to upload the announcement asset.';
            setError(message);
            throw caught;
        } finally {
            setUploadingAsset(false);
        }
    };
    const submit = async (publishNow: boolean) => {
        if (!draft) return;
        setError('');
        setNotice('');
        setSubmitting(true);
        try {
            const body = {
                announcementTypeId: Number(draft.announcementTypeId),
                facilityId: draft.facilityId ? Number(draft.facilityId) : undefined,
                title: draft.title,
                htmlContent: draft.htmlContent,
                publishNow,
                scheduledFor: publishNow ? undefined : new Date(draft.publishAt).toISOString(),
            };
            await request(draft.id ? `${base}/${draft.id}` : base, {
                token,
                method: draft.id ? 'PUT' : 'POST',
                body,
            });
            setDraft(null);
            if (!publishNow) setActiveTab('scheduled');
            setNotice(
                draft.id ? 'Announcement updated.' : publishNow ? 'Announcement published.' : 'Announcement scheduled.',
            );
            await load();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Unable to save announcement.');
        } finally {
            setSubmitting(false);
        }
    };
    const remove = async () => {
        if (!deleting || submitting) return;
        setSubmitting(true);
        try {
            await request(
                `${base}/${deleting.id}${scope === 'admin' ? `?facilityId=${encodeURIComponent(facilityId)}` : ''}`,
                { token, method: 'DELETE' },
            );
            setDeleting(null);
            setNotice('Announcement deleted.');
            await load();
        } catch (caught) {
            setDeleting(null);
            setError(caught instanceof Error ? caught.message : 'Unable to delete announcement.');
        } finally {
            setSubmitting(false);
        }
    };
    const nonAlerts = announcements.filter((item) => item.type !== 'notice' && item.type !== 'emergency');
    const alertCutoff = loadedAt - Number(alertAgeDays) * 24 * 60 * 60 * 1000;
    const alerts = announcements.filter(
        (item) =>
            (item.type === 'notice' || item.type === 'emergency') &&
            new Date(item.publishedAt).getTime() >= alertCutoff,
    );
    const upcoming = [...scheduled]
        .filter((item) => new Date(item.publishedAt).getTime() > loadedAt)
        .sort((left, right) => Date.parse(left.publishedAt) - Date.parse(right.publishedAt));
    const tabs = [
        {
            value: 'general' as const,
            label: 'General announcements',
            count: nonAlerts.length,
        },
        {
            value: 'alerts' as const,
            label: 'Portal alerts',
            count: alerts.length,
        },
        ...(canManage ? [{ value: 'scheduled' as const, label: 'Scheduled', count: upcoming.length }] : []),
    ];
    const edit = (item: Announcement) =>
        setDraft({
            id: item.id,
            announcementTypeId: String(types.find((type) => type.code === item.type)?.id ?? ''),
            facilityId: item.facilityId ? String(item.facilityId) : '',
            title: item.title,
            htmlContent: item.htmlContent,
            publishAt: toLocalInput(item.publishedAt),
        });
    const actions = (item: Announcement) => {
        return (
            <>
                <button
                    type="button"
                    onClick={() => edit(item)}
                    disabled={submitting}
                    className="rounded border border-slate-700 bg-slate-700 px-2 py-1 text-xs font-bold text-white hover:border-slate-800 hover:bg-slate-800"
                >
                    Edit
                </button>
                <button
                    type="button"
                    onClick={() => setDeleting(item)}
                    disabled={submitting}
                    className="rounded border border-red-700 bg-red-700 px-2 py-1 text-xs font-bold text-white hover:border-red-800 hover:bg-red-800"
                >
                    Delete
                </button>
            </>
        );
    };

    return (
        <section className="space-y-6">
            {!activeFacilityOnly && (
                <div className="announcement-workspace-toolbar flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                    <div className="min-w-0 overflow-x-auto">
                        <section aria-label="Announcement categories">
                            <TabbedUi
                                id="announcement-category"
                                label="Announcement categories"
                                items={tabs.map((tab) => ({
                                    value: tab.value,
                                    label: (
                                        <span className="inline-flex items-center gap-2">
                                            {tab.label}
                                            <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs tabular-nums">
                                                {tab.count}
                                            </span>
                                        </span>
                                    ),
                                }))}
                                value={activeTab}
                                onChange={setActiveTab}
                                className="min-w-max rounded-lg border border-slate-200 bg-slate-50 p-1"
                            />
                        </section>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                        {scope === 'root' && (
                            <div className="announcement-workspace-filter w-64 shrink-0">
                                <SearchableDropdown
                                    ariaLabel="Filter announcements by facility"
                                    value={facilityId}
                                    onChange={setFacilityId}
                                    placeholder="All facilities and network-wide"
                                    searchPlaceholder="Search facilities"
                                    options={[
                                        {
                                            value: '',
                                            label: 'All facilities and network-wide',
                                            selectedDescription: '',
                                        },
                                        ...facilities.map((facility) => ({
                                            value: String(facility.id),
                                            label: facility.name,
                                            selectedDescription: '',
                                        })),
                                    ]}
                                />
                            </div>
                        )}
                        {canManage && (
                            <button
                                type="button"
                                onClick={() => setDraft(blankDraft(facilityId))}
                                disabled={scope === 'admin' && !facilityId}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded bg-teal-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                            >
                                <IconPlus aria-hidden="true" className="size-4" />
                                Create announcement
                            </button>
                        )}
                    </div>
                </div>
            )}
            {(scope === 'admin' || activeFacilityOnly) && !facilityId && (
                <Notice tone="warning">
                    Choose an active facility from the portal switcher to manage its announcements.
                </Notice>
            )}
            {error && <Notice tone="danger">{error}</Notice>}
            {notice && <Notice tone="success">{notice}</Notice>}
            {draft && (
                <Modal
                    title={draft.id ? 'Edit announcement' : 'Create announcement'}
                    size="xl"
                    panelClassName="max-h-[calc(100dvh-2rem)]"
                    onClose={closeEditor}
                    closeLabel="Cancel"
                    isSubmitting={submitting}
                    footerActions={
                        <>
                            <button
                                type="button"
                                onClick={() => void submit(true)}
                                disabled={submitting}
                                className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {submitting ? 'Saving…' : 'Publish now'}
                            </button>
                            <button
                                type="submit"
                                form="announcement-form"
                                disabled={submitting}
                                className="rounded border border-teal-700 bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                Schedule publication
                            </button>
                        </>
                    }
                >
                    <form
                        id="announcement-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void submit(false);
                        }}
                        className="flex min-h-full flex-col gap-5"
                    >
                        <p className="text-sm text-slate-600">
                            Create a clear portal update for the selected audience. Use the editor to add accessible
                            headings, links, tables, and approved images or attachments; do not include patient
                            information or sensitive operational details.
                        </p>
                        {error && <Notice tone="danger">{error}</Notice>}
                        <div className="grid gap-4 md:grid-cols-3">
                            <label className="text-sm font-bold text-slate-700">
                                Type
                                <SearchableDropdown
                                    value={draft.announcementTypeId}
                                    onChange={(announcementTypeId) => setDraft({ ...draft, announcementTypeId })}
                                    placeholder="Choose a type"
                                    searchPlaceholder="Search types"
                                    options={types.map((type) => ({
                                        value: String(type.id),
                                        label: type.name,
                                        description: type.description,
                                        selectedDescription: '',
                                    }))}
                                />
                            </label>
                            {scope === 'root' && !activeFacilityOnly && (
                                <label className="text-sm font-bold text-slate-700">
                                    Audience
                                    <SearchableDropdown
                                        value={draft.facilityId}
                                        onChange={(facilityId) => setDraft({ ...draft, facilityId })}
                                        placeholder="Network-wide"
                                        searchPlaceholder="Search facilities"
                                        options={[
                                            {
                                                value: '',
                                                label: 'Network-wide',
                                                description: '',
                                                selectedDescription: '',
                                            },
                                            ...facilities.map((facility) => ({
                                                value: String(facility.id),
                                                label: facility.name,
                                                selectedDescription: '',
                                            })),
                                        ]}
                                    />
                                </label>
                            )}
                            <label className="text-sm font-bold text-slate-700">
                                Publish Date
                                <input
                                    required
                                    type="datetime-local"
                                    value={draft.publishAt}
                                    onChange={(event) => setDraft({ ...draft, publishAt: event.target.value })}
                                    className="mt-1.5 w-full rounded border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-800/10"
                                />
                            </label>
                            <label className="text-sm font-bold text-slate-700 md:col-span-3">
                                Title
                                <input
                                    required
                                    maxLength={160}
                                    value={draft.title}
                                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                                    className="mt-1.5 w-full rounded border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-800/10"
                                />
                            </label>
                            <label className="flex min-h-0 flex-1 flex-col text-sm font-bold text-slate-700 md:col-span-3">
                                Announcement content
                                <span className="mt-1 block text-xs font-normal text-slate-500">
                                    Format text with the toolbar. Links must use https:// or mailto: addresses; uploaded
                                    attachments are inserted as links.
                                </span>
                                <div className="mt-1.5 min-h-80 flex-1 font-normal">
                                    <AnnouncementEditor
                                        html={draft.htmlContent}
                                        onChange={(htmlContent) =>
                                            setDraft((current) => (current ? { ...current, htmlContent } : current))
                                        }
                                        onUploadAsset={uploadAsset}
                                        uploadingAsset={uploadingAsset}
                                    />
                                </div>
                            </label>
                        </div>
                    </form>
                </Modal>
            )}
            <>
                {activeFacilityOnly && (
                    <section aria-label="Announcement categories">
                        <TabbedUi
                            id="announcement-category"
                            label="Announcement categories"
                            items={tabs.map((tab) => ({
                                value: tab.value,
                                label: (
                                    <span className="inline-flex items-center gap-2">
                                        {tab.label}
                                        <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs tabular-nums">
                                            {tab.count}
                                        </span>
                                    </span>
                                ),
                            }))}
                            value={activeTab}
                            onChange={setActiveTab}
                            className="rounded-none border-x-0 border-t-0 bg-transparent px-0 pt-0"
                        />
                    </section>
                )}
                <TabbedPanel id="announcement-category" value="general" selectedValue={activeTab}>
                    <AnnouncementFeedColumn
                        title="General announcements"
                        description="A shared wall for news, advisories, and events in your current portal scope."
                        announcements={nonAlerts}
                        token={token}
                        detailHref={(item) => `${detailPath}/${item.id}`}
                        seamless
                    />
                </TabbedPanel>
                <TabbedPanel id="announcement-category" value="alerts" selectedValue={activeTab}>
                    <AnnouncementFeedColumn
                        title="Portal alerts"
                        description={`Notices and emergencies published within the last ${alertAgeDays} ${
                            alertAgeDays === '1' ? 'day' : 'days'
                        }, grouped by facility.`}
                        announcements={alerts}
                        token={token}
                        detailHref={(item) => `${detailPath}/${item.id}`}
                        presentation="alerts"
                        groupByFacility
                        seamless
                        headerAction={
                            <div className="w-36">
                                <SearchableDropdown
                                    ariaLabel="Choose portal alert publication window"
                                    value={alertAgeDays}
                                    onChange={setAlertAgeDays}
                                    placeholder="Choose days"
                                    searchPlaceholder="Search days"
                                    options={[1, 2, 3, 4, 5].map((days) => ({
                                        value: String(days),
                                        label: `${days} ${days === 1 ? 'day' : 'days'} ago`,
                                        selectedDescription: '',
                                    }))}
                                />
                            </div>
                        }
                    />
                </TabbedPanel>
                {canManage && (
                    <TabbedPanel id="announcement-category" value="scheduled" selectedValue={activeTab}>
                        <div className="grid gap-3 pt-4">
                            {upcoming.map((item) => (
                                <AnnouncementCard
                                    key={item.id}
                                    announcement={item}
                                    token={token}
                                    actions={actions(item)}
                                />
                            ))}
                            {!upcoming.length && <p className="text-sm text-slate-600">No scheduled announcements.</p>}
                        </div>
                    </TabbedPanel>
                )}
            </>
            <ConfirmDialog
                isOpen={Boolean(deleting)}
                title="Delete announcement"
                description="This removes the announcement and any scheduled display. This action cannot be undone."
                confirmLabel="Delete"
                onConfirm={() => void remove()}
                onCancel={() => setDeleting(null)}
            />
        </section>
    );
}
