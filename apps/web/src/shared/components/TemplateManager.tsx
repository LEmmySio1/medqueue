import SearchableDropdown from './SearchableDropdown';
import { EditorContent, useEditor } from '@tiptap/react';
import Emoji from '@tiptap/extension-emoji';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import InvisibleCharacters from '@tiptap/extension-invisible-characters';
import StarterKit from '@tiptap/starter-kit';
import { Table } from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import TextAlign from '@tiptap/extension-text-align';
import { BackgroundColor, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
    IconAlignCenter,
    IconAlignLeft,
    IconAlignRight,
    IconArrowBackUp,
    IconArrowForwardUp,
    IconBold,
    IconChevronDown,
    IconEyeOff,
    IconH1,
    IconHighlight,
    IconItalic,
    IconList,
    IconListCheck,
    IconListNumbers,
    IconMaximize,
    IconMoodSmile,
    IconPhoto,
    IconQuote,
    IconTable,
    IconTextSize,
    IconTypography,
    type Icon as TablerIcon,
} from '@tabler/icons-react';
import { downloadPdf, request, session, templateAssetUrl, uploadManagedFile } from '../../api.ts';
import { formatDisplayInstantDate } from '../../utils/dateTime.ts';
import { ConfirmDialog, LoadingState, Notice } from '.';
import Modal from './Modal.tsx';
import { TabbedUi } from './TabbedUi.tsx';
import EmailContentEditor from './EmailContentEditor.tsx';

type Scope = 'facility' | 'root';
type Template = {
    slug: string;
    scope?: 'facility' | 'global';
    kind: 'email' | 'report';
    name: string;
    description: string;
    dataContractKey: string;
    subject?: string | null;
    html?: string;
    revision?: number;
    updatedAt?: string;
    variables?: {
        path: string;
        label: string;
        description: string;
        valueType: 'text' | 'date' | 'number' | 'collection';
        required: boolean;
        loopable: boolean;
        itemFields?: {
            path: string;
            label: string;
            description: string;
            valueType: 'text' | 'date' | 'number';
            required: boolean;
        }[];
        group?: 'Portal links';
        requiresConfirmation?: boolean;
    }[];
};

const facilityId = () => sessionStorage.getItem('medqueue_active_facility') ?? '';
const date = (value?: string) => (value ? formatDisplayInstantDate(value) : 'Not yet updated');

const editorButton =
    'inline-grid size-9 place-items-center rounded-lg border border-transparent text-slate-600 transition hover:border-slate-200 hover:bg-white hover:text-teal-800 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 aria-pressed:border-teal-200 aria-pressed:bg-teal-100 aria-pressed:text-teal-950 aria-pressed:shadow-none disabled:cursor-not-allowed disabled:opacity-40';

type EditorIconName =
    | 'paragraph'
    | 'heading'
    | 'bold'
    | 'italic'
    | 'bullet-list'
    | 'ordered-list'
    | 'task-list'
    | 'quote'
    | 'align-left'
    | 'align-center'
    | 'align-right'
    | 'table'
    | 'image'
    | 'emoji'
    | 'font-size'
    | 'highlight'
    | 'invisible'
    | 'undo'
    | 'redo'
    | 'fullscreen'
    | 'chevron-down';

function EditorIcon({ name }: { name: EditorIconName }) {
    const icons: Record<EditorIconName, TablerIcon> = {
        paragraph: IconTextSize,
        heading: IconH1,
        bold: IconBold,
        italic: IconItalic,
        'bullet-list': IconList,
        'ordered-list': IconListNumbers,
        'task-list': IconListCheck,
        quote: IconQuote,
        'align-left': IconAlignLeft,
        'align-center': IconAlignCenter,
        'align-right': IconAlignRight,
        table: IconTable,
        image: IconPhoto,
        emoji: IconMoodSmile,
        'font-size': IconTypography,
        highlight: IconHighlight,
        invisible: IconEyeOff,
        undo: IconArrowBackUp,
        redo: IconArrowForwardUp,
        fullscreen: IconMaximize,
        'chevron-down': IconChevronDown,
    };
    const Icon = icons[name];
    return <Icon aria-hidden="true" className="size-4" stroke={1.9} />;
}

function ToolbarButton({
    label,
    icon,
    onClick,
    pressed,
    disabled,
}: {
    label: string;
    icon: EditorIconName;
    onClick: () => void;
    pressed?: boolean;
    disabled?: boolean;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={editorButton}
            aria-label={label}
            title={label}
            aria-pressed={pressed}
            disabled={disabled}
        >
            <EditorIcon name={icon} />
        </button>
    );
}

type TemplateVariable = NonNullable<Template['variables']>[number];

function variableToken(variable: TemplateVariable) {
    return `{{${variable.path}}}`;
}

type VariableMenuNode = {
    name: string;
    path: string;
    variable?: TemplateVariable;
    children: Map<string, VariableMenuNode>;
};

/** Builds a path tree so approved object properties remain discoverable at any nesting depth. */
function variableMenuTree(variables: TemplateVariable[]): VariableMenuNode[] {
    const roots = new Map<string, VariableMenuNode>();
    for (const variable of variables) {
        let nodes = roots;
        let path = '';
        for (const segment of variable.path.split('.')) {
            path = path ? `${path}.${segment}` : segment;
            const node = nodes.get(segment) ?? { name: segment, path, children: new Map<string, VariableMenuNode>() };
            nodes.set(segment, node);
            if (path === variable.path) node.variable = variable;
            nodes = node.children;
        }
    }
    return [...roots.values()];
}

function menuLabel(value: string) {
    return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (character) => character.toUpperCase());
}

function VariableInsertMenu({
    label,
    variables,
    onSelect,
    onSelectToken,
    disabled = false,
}: {
    label: string;
    variables: TemplateVariable[];
    onSelect: (variable: TemplateVariable) => void;
    onSelectToken: (token: string) => void;
    disabled?: boolean;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const menuId = `${label.toLowerCase().replaceAll(' ', '-')}-variable-menu`;

    useEffect(() => {
        if (!isOpen) return;
        const closeOnOutsidePointer = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setIsOpen(false);
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
                trigger.current?.focus();
            }
        };
        window.addEventListener('pointerdown', closeOnOutsidePointer);
        window.addEventListener('keydown', closeOnEscape);
        return () => {
            window.removeEventListener('pointerdown', closeOnOutsidePointer);
            window.removeEventListener('keydown', closeOnEscape);
        };
    }, [isOpen]);

    if (variables.length === 0) return null;
    const roots = variableMenuTree(variables);
    const selectToken = (token: string) => {
        onSelectToken(token);
        setIsOpen(false);
    };
    const nodeContent = (node: VariableMenuNode, depth = 0): ReactNode => {
        const variable = node.variable;
        const childNodes = [...node.children.values()];
        const hasProperties = childNodes.length > 0;
        const isCollection = variable?.loopable;
        return (
            <div key={node.path} className={depth ? 'ml-3 border-l border-slate-200 pl-2' : ''}>
                {hasProperties && !isCollection ? (
                    <details open={depth === 0} className="group rounded-lg">
                        <summary className="cursor-pointer list-none rounded-lg px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700">
                            <span className="flex items-center justify-between gap-2">
                                <span>{menuLabel(node.name)}</span>
                                <span className="font-mono text-[10px] font-semibold text-slate-500">{node.path}</span>
                            </span>
                        </summary>
                        <div className="space-y-1 pb-1">{childNodes.map((child) => nodeContent(child, depth + 1))}</div>
                    </details>
                ) : isCollection && variable ? (
                    <div className="rounded-lg border border-violet-100 bg-violet-50/60 p-2.5">
                        <span className="block text-xs font-bold text-slate-800">{variable.label}</span>
                        <span className="mt-0.5 block font-mono text-[10px] font-semibold text-violet-800">
                            {variable.path}[]
                        </span>
                        <p className="mt-1 text-[11px] leading-4 text-slate-600">
                            Repeat this section once for every item, then use an item property inside it.
                        </p>
                        <button
                            type="button"
                            role="menuitem"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() =>
                                selectToken(
                                    `{{#each ${variable.path}}}\n${variable.itemFields?.map((field) => `{{this.${field.path}}}`).join(' ') ?? ''}\n{{/each}}`,
                                )
                            }
                            className="mt-2 w-full rounded-md bg-white px-2 py-1.5 text-left text-[11px] font-bold text-violet-900 shadow-sm ring-1 ring-violet-200 transition hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                            Insert repeatable section
                        </button>
                        {variable.itemFields && variable.itemFields.length > 0 && (
                            <div className="mt-2 space-y-1 border-t border-violet-100 pt-2">
                                <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                    Item properties — use inside the repeatable section
                                </span>
                                {variable.itemFields.map((field) => (
                                    <button
                                        key={field.path}
                                        type="button"
                                        role="menuitem"
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => selectToken(`{{this.${field.path}}}`)}
                                        className="w-full rounded-md px-2 py-1.5 text-left transition hover:bg-white focus-visible:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
                                    >
                                        <span className="block text-[11px] font-bold text-slate-700">
                                            {field.label}
                                        </span>
                                        <span className="block font-mono text-[10px] font-semibold text-violet-800">
                                            {`{{this.${field.path}}}`}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ) : variable ? (
                    <button
                        type="button"
                        role="menuitem"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            onSelect(variable);
                            setIsOpen(false);
                        }}
                        className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-teal-50 focus-visible:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
                    >
                        <span className="block text-xs font-bold text-slate-800">{variable.label}</span>
                        <span className="mt-0.5 block truncate font-mono text-[10px] font-semibold text-teal-800">
                            {variableToken(variable)}
                        </span>
                    </button>
                ) : null}
            </div>
        );
    };

    return (
        <div ref={root} className="relative min-w-0">
            <button
                type="button"
                ref={trigger}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-controls={isOpen ? menuId : undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setIsOpen((open) => !open)}
                disabled={disabled}
                className="inline-flex h-9 max-w-44 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-xs font-bold text-slate-700 transition hover:border-slate-200 hover:bg-white hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 aria-expanded:border-slate-200 aria-expanded:bg-white aria-expanded:text-teal-900"
            >
                <span className="truncate">{label}</span>
                <EditorIcon name="chevron-down" />
            </button>
            {isOpen && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label={label}
                    className="absolute left-0 top-11 z-30 w-72 overflow-hidden rounded-xl border border-slate-200 bg-[var(--portal-surface)] p-1.5 shadow-lg"
                >
                    <p className="px-2.5 py-2 text-[10px] font-bold uppercase tracking-[.12em] text-slate-500">
                        Insert approved data
                    </p>
                    <div className="max-h-64 overflow-y-auto">{roots.map((node) => nodeContent(node))}</div>
                </div>
            )}
        </div>
    );
}

/** Renders the rich-text surface while preserving the server-owned HTML template format. */
function RichTemplateEditor({
    html,
    onChange,
    onReady,
    onUploadImage,
    variables,
    onConfirmVariable,
    onFullscreen,
    isFullscreen = false,
    fillAvailableHeight = false,
}: {
    html: string;
    onChange: (html: string) => void;
    onReady: (insert: (path: string) => void) => void;
    onUploadImage: (file: File) => Promise<string>;
    variables?: Template['variables'];
    onConfirmVariable?: (path: string) => void;
    onFullscreen?: () => void;
    isFullscreen?: boolean;
    fillAvailableHeight?: boolean;
}) {
    const imageInput = useRef<HTMLInputElement>(null);
    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;
    const editor = useEditor({
        extensions: [
            StarterKit,
            Image.configure({ HTMLAttributes: { class: 'my-5 max-w-full rounded border border-slate-200' } }),
            TextStyle,
            BackgroundColor,
            FontSize,
            Highlight.configure({ multicolor: true }),
            TextAlign.configure({ types: ['heading', 'paragraph'] }),
            InvisibleCharacters.configure({ visible: false }),
            Emoji,
            TaskList,
            TaskItem.configure({ nested: true }),
            Table.configure({ resizable: false }),
            TableRow,
            TableHeader,
            TableCell,
        ],
        content: html,
        editorProps: {
            attributes: {
                class: `${fillAvailableHeight ? 'min-h-full' : 'min-h-[44rem]'} tiptap-document tiptap-report-document mx-auto max-w-[52rem] border border-slate-200 px-6 py-8 text-[15px] leading-7 shadow-md outline-none sm:px-10 sm:py-12 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-extrabold [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-3 [&_table]:my-5 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-200 [&_td]:p-3 [&_th]:border [&_th]:border-slate-200 [&_th]:bg-teal-50 [&_th]:p-3 [&_th]:text-left [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6`,
                'aria-label': 'Template message content',
            },
        },
        onUpdate: ({ editor: activeEditor }) => onChange(activeEditor.getHTML()),
    });
    const contentReady = editor !== null;

    useEffect(() => {
        if (!editor || editor.getHTML() === html) return;
        editor.commands.setContent(html, { emitUpdate: false });
        const normalizedHtml = editor.getHTML();
        if (normalizedHtml !== html) onChange(normalizedHtml);
    }, [editor, html]);

    useEffect(() => {
        if (editor)
            onReadyRef.current((path) =>
                editor
                    .chain()
                    .focus()
                    .insertContent({ type: 'text', text: `{{${path}}}` })
                    .run(),
            );
    }, [editor]);

    if (!editor) return <div className="min-h-[28rem] animate-pulse bg-slate-50" aria-label="Loading editor" />;

    const portalLinks = variables?.filter((variable) => variable.group === 'Portal links') ?? [];
    const availableData = variables?.filter((variable) => variable.group !== 'Portal links') ?? [];
    const applyVariable = (variable: TemplateVariable) => {
        if (variable.requiresConfirmation) {
            onConfirmVariable?.(variable.path);
            return;
        }
        editor
            .chain()
            .focus()
            .insertContent({ type: 'text', text: variableToken(variable) })
            .run();
    };
    const applyToken = (token: string) => editor.chain().focus().insertContent({ type: 'text', text: token }).run();

    return (
        <div
            className={`${fillAvailableHeight ? 'flex h-full min-h-0 flex-col' : 'overflow-hidden'} relative rounded-xl border border-[var(--portal-border)] bg-[var(--portal-surface)] shadow-md`}
            aria-busy={!contentReady}
        >
            <div
                className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[var(--portal-border)] bg-[var(--portal-surface-raised)] p-2.5"
                role="toolbar"
                aria-label="Text formatting"
            >
                <VariableInsertMenu
                    label="Portal links"
                    variables={portalLinks}
                    onSelect={applyVariable}
                    onSelectToken={applyToken}
                />
                <VariableInsertMenu
                    label="Available data"
                    variables={availableData}
                    onSelect={applyVariable}
                    onSelectToken={applyToken}
                />
                {(portalLinks.length > 0 || availableData.length > 0) && (
                    <span className="mx-1 h-5 border-l border-[var(--portal-border)]" aria-hidden="true" />
                )}
                <ToolbarButton
                    label="Paragraph"
                    icon="paragraph"
                    onClick={() => editor.chain().focus().setParagraph().run()}
                    pressed={editor.isActive('paragraph')}
                />
                <ToolbarButton
                    label="Heading"
                    icon="heading"
                    onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                    pressed={editor.isActive('heading', { level: 2 })}
                />
                <span className="mx-1 h-5 border-l border-[var(--portal-border)]" aria-hidden="true" />
                <ToolbarButton
                    label="Bold"
                    icon="bold"
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    pressed={editor.isActive('bold')}
                />
                <ToolbarButton
                    label="Italic"
                    icon="italic"
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    pressed={editor.isActive('italic')}
                />
                <label
                    className="relative inline-grid size-9 cursor-pointer place-items-center rounded-lg bg-amber-100 text-slate-700 transition hover:bg-amber-200 hover:shadow-sm"
                    title="Background color"
                >
                    <span className="sr-only">Background color</span>
                    <EditorIcon name="highlight" />
                    <input
                        aria-label="Background color"
                        type="color"
                        defaultValue="#fef3c7"
                        onChange={(event) => editor.chain().focus().setBackgroundColor(event.target.value).run()}
                        className="absolute inset-0 cursor-pointer opacity-0"
                    />
                </label>
                <div className="w-24" title="Font size">
                    <SearchableDropdown
                        options={['14', '16', '18', '24'].map((size) => ({ value: `${size}px`, label: size }))}
                        value=""
                        onChange={(value) => {
                            if (value) editor.chain().focus().setFontSize(value).run();
                        }}
                        placeholder="Size"
                        ariaLabel="Font size"
                        searchPlaceholder="Search sizes"
                        triggerClassName="!py-1 !text-xs"
                    />
                </div>
                <ToolbarButton
                    label="Highlight"
                    icon="highlight"
                    onClick={() => editor.chain().focus().toggleHighlight({ color: '#fef3c7' }).run()}
                    pressed={editor.isActive('highlight')}
                />
                <span className="mx-1 h-5 border-l border-[var(--portal-border)]" aria-hidden="true" />
                <ToolbarButton
                    label="Bullet list"
                    icon="bullet-list"
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    pressed={editor.isActive('bulletList')}
                />
                <ToolbarButton
                    label="Numbered list"
                    icon="ordered-list"
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    pressed={editor.isActive('orderedList')}
                />
                <ToolbarButton
                    label="Task list"
                    icon="task-list"
                    onClick={() => editor.chain().focus().toggleTaskList().run()}
                    pressed={editor.isActive('taskList')}
                />
                <ToolbarButton
                    label="Blockquote"
                    icon="quote"
                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                    pressed={editor.isActive('blockquote')}
                />
                <ToolbarButton
                    label="Align left"
                    icon="align-left"
                    onClick={() => editor.chain().focus().setTextAlign('left').run()}
                    pressed={editor.isActive({ textAlign: 'left' })}
                />
                <ToolbarButton
                    label="Align center"
                    icon="align-center"
                    onClick={() => editor.chain().focus().setTextAlign('center').run()}
                    pressed={editor.isActive({ textAlign: 'center' })}
                />
                <ToolbarButton
                    label="Align right"
                    icon="align-right"
                    onClick={() => editor.chain().focus().setTextAlign('right').run()}
                    pressed={editor.isActive({ textAlign: 'right' })}
                />
                <ToolbarButton
                    label="Insert table"
                    icon="table"
                    onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                />
                <input
                    ref={imageInput}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        void onUploadImage(file)
                            .then((url) => editor.chain().focus().setImage({ src: url, alt: file.name }).run())
                            .catch(() => undefined);
                    }}
                />
                <ToolbarButton
                    label="Upload and insert image"
                    icon="image"
                    onClick={() => imageInput.current?.click()}
                />
                <ToolbarButton
                    label="Insert emoji"
                    icon="emoji"
                    onClick={() => editor.chain().focus().setEmoji('smile').run()}
                />
                <ToolbarButton
                    label="Show or hide invisible characters"
                    icon="invisible"
                    onClick={() => editor.commands.toggleInvisibleCharacters()}
                    pressed={editor.storage.invisibleCharacters.visibility()}
                />
                <span className="mx-1 h-5 border-l border-[var(--portal-border)]" aria-hidden="true" />
                <ToolbarButton
                    label="Undo"
                    icon="undo"
                    onClick={() => editor.chain().focus().undo().run()}
                    disabled={!editor.can().undo()}
                />
                <ToolbarButton
                    label="Redo"
                    icon="redo"
                    onClick={() => editor.chain().focus().redo().run()}
                    disabled={!editor.can().redo()}
                />
                {onFullscreen && (
                    <ToolbarButton
                        label={isFullscreen ? 'Exit full screen' : 'Full screen'}
                        icon="fullscreen"
                        onClick={onFullscreen}
                    />
                )}
            </div>
            <div
                className={`${fillAvailableHeight ? 'min-h-0 flex-1' : ''} overflow-auto bg-[var(--portal-canvas)] p-3 sm:p-6`}
            >
                <EditorContent editor={editor} />
            </div>
            {!contentReady && (
                <div className="absolute inset-0 z-10 grid place-items-center bg-white/90" role="status">
                    <span className="text-sm font-semibold text-slate-600">Loading template content…</span>
                </div>
            )}
        </div>
    );
}

/** Manages protected template assignments for one facility or root-owned global defaults. */
export default function TemplateManager({ scope }: { scope: Scope }) {
    const current = session();
    const [templates, setTemplates] = useState<Template[]>([]);
    const [selected, setSelected] = useState<Template | null>(null);
    const [templateKind, setTemplateKind] = useState<Template['kind']>('email');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [downloadingSample, setDownloadingSample] = useState(false);
    const [sendingSample, setSendingSample] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const [pendingRootPortalVariable, setPendingRootPortalVariable] = useState<string | null>(null);
    const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
    const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
    const activeFacility = facilityId();
    const base = scope === 'root' ? '/root/templates' : '/admin/templates';
    const query = scope === 'facility' ? `?facilityId=${encodeURIComponent(activeFacility)}` : '';
    const sharedTemplates =
        scope === 'root' ? templates.filter((template) => template.scope !== 'facility') : templates;
    const visibleTemplates = sharedTemplates.filter((template) => template.kind === templateKind);

    const load = async () => {
        if (!current?.token || (scope === 'facility' && !activeFacility)) {
            setTemplates([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const result = await request<{ data: Template[] }>(`${base}${query}`, { token: current.token });
            setTemplates(result.data);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Templates could not be loaded.',
            });
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        void load();
    }, [activeFacility, current?.token, scope]);

    const open = async (template: Template) => {
        if (!current?.token) return;
        setInsertVariable(null);
        setInsertTemplateSyntax(null);
        try {
            const result = await request<{ data: Template }>(`${base}/${encodeURIComponent(template.slug)}${query}`, {
                token: current.token,
            });
            setSelected(result.data);
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Template could not be opened.',
            });
        }
    };
    const save = async () => {
        if (!current?.token || !selected) return;
        setSaving(true);
        setNotice(null);
        try {
            const sent = selected.html ?? '';
            const saved = await request<{ data?: { html?: string } }>(
                `${base}/${encodeURIComponent(selected.slug)}${query}`,
                {
                    method: 'PUT',
                    token: current.token,
                    body: { subject: selected.subject ?? null, html: sent },
                },
            );
            // The server cleans template HTML on save and returns what it stored; say so when that differs.
            const changed =
                selected.kind === 'email' &&
                typeof saved.data?.html === 'string' &&
                saved.data.html.trim() !== sent.trim();
            setNotice({
                tone: 'success',
                message: changed
                    ? 'Template saved. The server cleans template HTML on save and removes unsupported markup such as scripts, event handlers and unsafe links or images. Reopen the template to review the stored version.'
                    : 'Template saved. Live delivery will use authorized server-side data.',
            });
            setSelected(null);
            await load();
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Template could not be saved.',
            });
        } finally {
            setSaving(false);
        }
    };
    const reset = async () => {
        if (!current?.token || !selected) return;
        setResetting(true);
        try {
            await request(`${base}/${encodeURIComponent(selected.slug)}/reset${query}`, {
                method: 'POST',
                token: current.token,
            });
            setNotice({ tone: 'success', message: 'Template reset to the latest approved default.' });
            setConfirmReset(false);
            setSelected(null);
            await load();
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Template could not be reset.',
            });
        } finally {
            setResetting(false);
        }
    };
    const downloadSample = async () => {
        if (!current?.token || !selected || selected.kind !== 'report') return;
        setDownloadingSample(true);
        setNotice(null);
        try {
            const blob = await downloadPdf(
                `${base}/${encodeURIComponent(selected.slug)}/sample-pdf${query}`,
                current.token,
                {
                    html: selected.html,
                },
            );
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${selected.slug}-sample.pdf`;
            link.click();
            URL.revokeObjectURL(url);
            setNotice({ tone: 'success', message: 'Sample PDF downloaded using fixture-only data.' });
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Sample PDF could not be downloaded.',
            });
        } finally {
            setDownloadingSample(false);
        }
    };
    const sendSample = async () => {
        if (!current?.token || !selected || selected.kind !== 'email') return;
        setSendingSample(true);
        setNotice(null);
        try {
            const result = await request<{ message?: string }>(
                `${base}/${encodeURIComponent(selected.slug)}/sample-email${query}`,
                {
                    method: 'POST',
                    token: current.token,
                    body: { subject: selected.subject ?? null, html: selected.html },
                },
            );
            setNotice({ tone: 'success', message: result.message ?? `Sample email sent to ${current.email}.` });
        } catch (error) {
            setNotice({
                tone: 'danger',
                message: error instanceof Error ? error.message : 'Sample email could not be sent.',
            });
        } finally {
            setSendingSample(false);
        }
    };
    const [insertVariable, setInsertVariable] = useState<((path: string) => void) | null>(null);
    const [insertTemplateSyntax, setInsertTemplateSyntax] = useState<((content: string) => void) | null>(null);
    const uploadImage = async (file: File) => {
        if (!current?.token) throw new Error('Sign in again to upload a template image.');
        setUploadingImage(true);
        setNotice(null);
        try {
            const result = await uploadManagedFile(file, current.token, 'public', true);
            setNotice({ tone: 'success', message: 'Template image uploaded. Save the template to publish it.' });
            return templateAssetUrl(result.data.id);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Template image could not be uploaded.';
            setNotice({ tone: 'danger', message });
            throw error;
        } finally {
            setUploadingImage(false);
        }
    };
    const emailPortalLinks = selected?.variables?.filter((variable) => variable.group === 'Portal links') ?? [];
    const emailAvailableData = selected?.variables?.filter((variable) => variable.group !== 'Portal links') ?? [];
    const insertEmailVariable = (variable: TemplateVariable) => {
        if (variable.requiresConfirmation) {
            setPendingRootPortalVariable(variable.path);
            return;
        }
        insertVariable?.(variable.path);
    };
    const insertEmailTemplateSyntax = (content: string) => insertTemplateSyntax?.(content);
    const emailVariableToolbar =
        selected?.kind === 'email' && (emailPortalLinks.length > 0 || emailAvailableData.length > 0) ? (
            <>
                <VariableInsertMenu
                    label="Portal links"
                    variables={emailPortalLinks}
                    onSelect={insertEmailVariable}
                    onSelectToken={insertEmailTemplateSyntax}
                    disabled={!insertVariable}
                />
                <VariableInsertMenu
                    label="Available data"
                    variables={emailAvailableData}
                    onSelect={insertEmailVariable}
                    onSelectToken={insertEmailTemplateSyntax}
                    disabled={!insertVariable}
                />
            </>
        ) : null;

    return (
        <main className="w-full">
            <section className="portal-page-header">
                <div className="p-6 sm:p-8">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            {scope === 'root' ? 'Network publishing desk' : 'Facility publishing desk'}
                        </p>
                        <h1 className="mt-2 text-balance text-3xl font-extrabold text-slate-900 sm:text-4xl">
                            Template Manager
                        </h1>
                        <p className="mt-3 max-w-2xl text-pretty text-sm leading-6 text-slate-600">
                            Edit approved templates with safe variables. Patient data is rendered only when the server
                            authorizes delivery.
                        </p>
                    </div>
                </div>
            </section>
            {notice && (
                <div className="mt-6" aria-live="polite">
                    <Notice tone={notice.tone}>{notice.message}</Notice>
                </div>
            )}
            {loading ? (
                <div className="mt-10">
                    <LoadingState label="Loading templates" />
                </div>
            ) : templates.length === 0 ? (
                <section className="mt-6 rounded border border-dashed border-slate-300 bg-white p-10 text-center">
                    <h2 className="text-lg font-extrabold text-teal-950">No templates to show</h2>
                    <p className="mt-2 text-sm text-slate-600">
                        {scope === 'facility' && !activeFacility
                            ? 'Select an authorized facility to see its assigned templates.'
                            : 'Templates will appear here once they are available.'}
                    </p>
                </section>
            ) : (
                <section className="mt-6 grid min-h-[42rem] items-stretch overflow-hidden rounded border border-slate-200 bg-white shadow-sm lg:grid-cols-[16rem_minmax(0,1fr)]">
                    <aside
                        className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-50 lg:h-full lg:border-r lg:border-b-0"
                        aria-label="Templates"
                    >
                        <div className="bg-white pt-4">
                            <div className="px-4 pb-3">
                                <p className="font-mono text-xs font-bold uppercase tracking-[.14em] text-teal-800">
                                    Templates
                                </p>
                                <p className="mt-1 text-xs text-slate-500">Choose a template to edit.</p>
                            </div>
                            <TabbedUi
                                id={`${scope}-template-list`}
                                label="Template type"
                                value={templateKind}
                                onChange={(kind) => {
                                    setTemplateKind(kind);
                                    setSelected(null);
                                    setIsEditorFullscreen(false);
                                }}
                                className="w-full [&>button]:flex-1 [&>button]:justify-center"
                                items={[
                                    { value: 'email', label: 'Email' },
                                    { value: 'report', label: 'Report' },
                                ]}
                            />
                        </div>
                        <div className="min-h-0 flex-1 basis-0 overflow-y-auto bg-slate-50 p-2">
                            {visibleTemplates.length === 0 ? (
                                <p className="p-3 text-sm leading-6 text-slate-500">
                                    No {templateKind} templates are available.
                                </p>
                            ) : (
                                visibleTemplates.map((item) => {
                                    const isActive = selected?.slug === item.slug;
                                    return (
                                        <button
                                            key={item.slug}
                                            type="button"
                                            onClick={() => void open(item)}
                                            className={`mb-1 w-full rounded p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${isActive ? 'bg-teal-50 text-teal-950' : 'text-slate-700 hover:bg-teal-50'}`}
                                            aria-current={isActive ? 'page' : undefined}
                                        >
                                            <span className="block font-mono text-[10px] font-bold uppercase tracking-wide text-teal-700">
                                                {item.kind}
                                            </span>
                                            <span className="mt-1 block text-sm font-extrabold">{item.name}</span>
                                            <span className="mt-1 block text-xs text-slate-500">
                                                Rev. {item.revision ?? '—'} · {date(item.updatedAt)}
                                            </span>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </aside>
                    <div className="min-w-0 bg-white">
                        {selected ? (
                            <div className="flex min-h-full flex-col">
                                <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="rounded bg-teal-50 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wide text-teal-800">
                                                {selected.kind}
                                            </span>
                                            <span className="text-xs text-slate-500">
                                                Revision {selected.revision ?? '—'}
                                            </span>
                                        </div>
                                        <h2 className="mt-2 text-xl font-extrabold text-teal-950">{selected.name}</h2>
                                        <p className="mt-1 text-sm text-slate-600">{selected.description}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {selected.kind === 'report' ? (
                                            <button
                                                type="button"
                                                onClick={() => void downloadSample()}
                                                disabled={downloadingSample || uploadingImage || !selected.html?.trim()}
                                                className="rounded border border-teal-700 bg-teal-700 px-3 py-2 text-sm font-bold text-white hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {downloadingSample ? 'Generating sample…' : 'Download sample PDF'}
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => void sendSample()}
                                                disabled={sendingSample || uploadingImage || !selected.html?.trim()}
                                                className="rounded border border-teal-700 bg-teal-700 px-3 py-2 text-sm font-bold text-white hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {sendingSample ? 'Sending sample…' : 'Send sample email'}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => void save()}
                                            disabled={saving || uploadingImage || !selected.html?.trim()}
                                            className="rounded bg-teal-700 px-3 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                                        >
                                            {saving ? 'Saving…' : uploadingImage ? 'Uploading image…' : 'Save changes'}
                                        </button>
                                    </div>
                                </header>
                                <div className="flex flex-1 flex-col gap-5 p-5 sm:p-6">
                                    <div className="min-w-0 space-y-4">
                                        <p className="rounded border border-teal-100 bg-teal-50 px-3 py-2 text-xs leading-5 text-teal-950">
                                            {selected.kind === 'report'
                                                ? 'Sample PDFs use fixture-only report data and include unsaved editor changes.'
                                                : `Sample emails use fixture-only data and are sent only to ${current?.email ?? 'your signed-in address'}.`}
                                        </p>
                                        {selected.kind === 'email' && (
                                            <label className="block text-sm font-bold text-slate-700">
                                                Email subject
                                                <input
                                                    value={selected.subject ?? ''}
                                                    onChange={(event) =>
                                                        setSelected({ ...selected, subject: event.target.value })
                                                    }
                                                    className="mt-2 w-full"
                                                    maxLength={500}
                                                />
                                            </label>
                                        )}
                                        <div className="mb-6">
                                            <div className="mb-2 flex items-center justify-between gap-3">
                                                <label className="text-sm font-bold text-slate-700">
                                                    Message content
                                                </label>
                                                <span className="text-xs text-slate-500">Rich-text editor</span>
                                            </div>
                                            {isEditorFullscreen ? (
                                                <Modal
                                                    title={`${selected.name} editor`}
                                                    onClose={() => setIsEditorFullscreen(false)}
                                                    size="full"
                                                    bodyScrollable={false}
                                                    bodyClassName="p-4 sm:p-5"
                                                >
                                                    <div className="min-h-0 flex-1">
                                                        {selected.kind === 'email' ? (
                                                            <EmailContentEditor
                                                                key={selected.slug}
                                                                html={selected.html ?? ''}
                                                                fullWidth
                                                                onChange={(html) =>
                                                                    setSelected((item) =>
                                                                        item ? { ...item, html } : item,
                                                                    )
                                                                }
                                                                onReady={(insert, insertContent) => {
                                                                    setInsertVariable(() => insert);
                                                                    setInsertTemplateSyntax(() => insertContent);
                                                                }}
                                                                onUploadImage={uploadImage}
                                                                toolbar={emailVariableToolbar}
                                                                fillAvailableHeight
                                                            />
                                                        ) : (
                                                            <RichTemplateEditor
                                                                html={selected.html ?? ''}
                                                                onChange={(html) =>
                                                                    setSelected((item) =>
                                                                        item ? { ...item, html } : item,
                                                                    )
                                                                }
                                                                onReady={(insert) => setInsertVariable(() => insert)}
                                                                onUploadImage={uploadImage}
                                                                variables={selected.variables}
                                                                onConfirmVariable={setPendingRootPortalVariable}
                                                                onFullscreen={() => setIsEditorFullscreen(false)}
                                                                isFullscreen
                                                                fillAvailableHeight
                                                            />
                                                        )}
                                                    </div>
                                                </Modal>
                                            ) : selected.kind === 'email' ? (
                                                <EmailContentEditor
                                                    key={selected.slug}
                                                    html={selected.html ?? ''}
                                                    fullWidth
                                                    onChange={(html) =>
                                                        setSelected((item) => (item ? { ...item, html } : item))
                                                    }
                                                    onReady={(insert, insertContent) => {
                                                        setInsertVariable(() => insert);
                                                        setInsertTemplateSyntax(() => insertContent);
                                                    }}
                                                    onUploadImage={uploadImage}
                                                    toolbar={emailVariableToolbar}
                                                />
                                            ) : (
                                                <RichTemplateEditor
                                                    html={selected.html ?? ''}
                                                    onChange={(html) =>
                                                        setSelected((item) => (item ? { ...item, html } : item))
                                                    }
                                                    onReady={(insert) => setInsertVariable(() => insert)}
                                                    onUploadImage={uploadImage}
                                                    variables={selected.variables}
                                                    onConfirmVariable={setPendingRootPortalVariable}
                                                    onFullscreen={() => setIsEditorFullscreen(true)}
                                                />
                                            )}
                                        </div>
                                        {scope === 'facility' && (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmReset(true)}
                                                className="text-sm font-bold text-red-700 underline underline-offset-4"
                                            >
                                                Reset to approved default
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex min-h-[28rem] items-center justify-center p-8 text-center">
                                <div>
                                    <h2 className="text-lg font-extrabold text-teal-950">Select a template</h2>
                                    <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">
                                        Open a template from the left panel to edit its approved content and variables.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            )}
            <ConfirmDialog
                isOpen={confirmReset}
                title="Reset this template?"
                description="This replaces the facility copy with the latest root-approved default. This cannot be undone from this page."
                confirmLabel={resetting ? 'Resetting…' : 'Reset template'}
                confirmDisabled={resetting}
                onConfirm={() => void reset()}
                onCancel={() => setConfirmReset(false)}
            />
            <ConfirmDialog
                isOpen={pendingRootPortalVariable !== null}
                title="Insert the root portal URL?"
                description="This link leads to the database-wide root administration portal. Confirm that it belongs in this template."
                confirmLabel="Insert root URL"
                onConfirm={() => {
                    if (pendingRootPortalVariable) insertVariable?.(pendingRootPortalVariable);
                    setPendingRootPortalVariable(null);
                }}
                onCancel={() => setPendingRootPortalVariable(null)}
            />
        </main>
    );
}
