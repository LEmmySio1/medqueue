import { EditorContent, type JSONContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { parseConsultationDocument } from '../../utils/consultationDocument';
import { MarkdownContent } from './MarkdownContent';

function StructuredOutcome({ document, inline }: { document: JSONContent; inline: boolean }) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                codeBlock: false,
                code: false,
                horizontalRule: false,
                link: false,
                strike: false,
                underline: false,
            }),
        ],
        content: document,
        editable: false,
        editorProps: {
            attributes: {
                class: `${inline ? 'bg-transparent text-inherit' : 'tiptap-document'} space-y-2 break-words text-sm leading-6 [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-5 [&_ul]:pl-5`,
            },
        },
    });
    return <EditorContent editor={editor} />;
}

/** Renders saved structured and legacy consultation text safely. @example <ConsultationOutcomeContent value={diagnosis} /> */
export default function ConsultationOutcomeContent({
    value,
    fallback = '—',
    inline = false,
}: {
    value: unknown;
    fallback?: string;
    inline?: boolean;
}) {
    if (typeof value !== 'string' || !value.trim()) return <>{fallback}</>;
    const document = parseConsultationDocument(value);
    return document ? (
        <StructuredOutcome key={value} document={document} inline={inline} />
    ) : (
        <MarkdownContent value={value} />
    );
}
