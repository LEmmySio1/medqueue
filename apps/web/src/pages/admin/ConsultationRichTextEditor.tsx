import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { type ReactNode, useEffect } from 'react';
import { parseConsultationDocument } from '../../utils/consultationDocument';

type RichTextEditorProps = {
    label: string;
    value: string;
    disabled: boolean;
    onChange: (value: string) => void;
};

/** Provides a minimal structured clinical editor without an untrusted HTML preview. */
export default function ConsultationRichTextEditor({ label, value, disabled, onChange }: RichTextEditorProps) {
    const editor = useEditor({
        extensions: [StarterKit.configure({ heading: false, blockquote: false, codeBlock: false, code: false })],
        content: parseConsultationDocument(value) ?? value,
        editable: !disabled,
        editorProps: {
            attributes: {
                'aria-label': label,
                'aria-required': 'true',
                class: 'tiptap-document min-h-36 px-4 py-3 text-sm leading-6 outline-none',
                role: 'textbox',
            },
        },
        onUpdate: ({ editor: currentEditor }) => onChange(JSON.stringify(currentEditor.getJSON())),
    });

    useEffect(() => {
        if (!editor || value === JSON.stringify(editor.getJSON())) return;
        editor.commands.setContent(parseConsultationDocument(value) ?? value, { emitUpdate: false });
    }, [editor, value]);

    const control = (label: string, action: () => void, active = false, children: ReactNode = label) => (
        <button
            type="button"
            aria-label={label}
            aria-pressed={active}
            disabled={disabled || !editor}
            onClick={action}
            className="rounded-[3px] border border-transparent px-2 py-1 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 aria-pressed:border-teal-300 aria-pressed:bg-teal-50 aria-pressed:text-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
            {children}
        </button>
    );

    return (
        <section className="overflow-hidden rounded-[3px] border border-slate-200 bg-white shadow-sm focus-within:border-teal-700 focus-within:ring-4 focus-within:ring-teal-800/10">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <span className="text-sm font-extrabold text-slate-800">{label}</span>
                <span className="text-xs font-semibold text-slate-500">Required</span>
            </div>
            <div
                className="flex flex-wrap gap-1 border-b border-slate-100 bg-slate-50/70 p-2"
                role="toolbar"
                aria-label={`${label} formatting`}
            >
                {control(
                    'Bold',
                    () => editor?.chain().focus().toggleBold().run(),
                    editor?.isActive('bold'),
                    <strong>B</strong>,
                )}
                {control(
                    'Italic',
                    () => editor?.chain().focus().toggleItalic().run(),
                    editor?.isActive('italic'),
                    <em>I</em>,
                )}
                {control(
                    'Bulleted list',
                    () => editor?.chain().focus().toggleBulletList().run(),
                    editor?.isActive('bulletList'),
                    'Bullets',
                )}
                {control(
                    'Numbered list',
                    () => editor?.chain().focus().toggleOrderedList().run(),
                    editor?.isActive('orderedList'),
                    'Numbered',
                )}
            </div>
            <EditorContent editor={editor} />
        </section>
    );
}
