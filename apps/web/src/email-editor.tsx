import { EmailEditor, type EmailEditorRef } from '@react-email/editor';
import '@react-email/editor/themes/default.css';
import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './email-editor.css';

type ParentMessage =
    | { type: 'email-editor:set-content'; html: string }
    | { type: 'email-editor:insert-variable'; path: string }
    | { type: 'email-editor:insert-content'; content: string }
    | { type: 'email-editor:upload-result'; requestId: string; url?: string; error?: boolean };

const parentOrigin = window.location.origin;
const post = (message: object) => window.parent.postMessage(message, parentOrigin);

function EmailEditorFrame() {
    const editor = useRef<EmailEditorRef>(null);
    const pendingContent = useRef('');
    const hasPendingContent = useRef(false);
    const editorReady = useRef(false);
    const lastSelection = useRef({ from: 1, to: 1 });
    const uploads = useRef(new Map<string, { resolve: (value: { url: string }) => void; reject: () => void }>());

    const rememberSelection = () => {
        const activeEditor = editor.current?.editor;
        if (!activeEditor) return;
        const { from, to } = activeEditor.state.selection;
        lastSelection.current = { from, to };
    };

    useEffect(() => {
        const onMessage = (event: MessageEvent<ParentMessage>) => {
            if (event.origin !== parentOrigin || event.source !== window.parent) return;
            if (event.data.type === 'email-editor:set-content') {
                pendingContent.current = event.data.html;
                hasPendingContent.current = true;
                if (editorReady.current) {
                    editor.current?.editor?.commands.setContent(event.data.html, { emitUpdate: false });
                    rememberSelection();
                    post({ type: 'email-editor:content-ready' });
                }
                return;
            }
            if (
                event.data.type === 'email-editor:insert-variable' ||
                event.data.type === 'email-editor:insert-content'
            ) {
                const activeEditor = editor.current?.editor;
                if (!activeEditor) return;
                const { from, to } = lastSelection.current;
                activeEditor
                    .chain()
                    .focus()
                    .insertContentAt(
                        { from, to },
                        {
                            type: 'text',
                            text:
                                event.data.type === 'email-editor:insert-variable'
                                    ? `{{${event.data.path}}}`
                                    : event.data.content,
                        },
                    )
                    .run();
                return;
            }
            if (event.data.type === 'email-editor:upload-result') {
                const request = uploads.current.get(event.data.requestId);
                if (!request) return;
                uploads.current.delete(event.data.requestId);
                if (event.data.error || !event.data.url) request.reject();
                else request.resolve({ url: event.data.url });
            }
        };
        window.addEventListener('message', onMessage);
        post({ type: 'email-editor:request-content' });
        return () => window.removeEventListener('message', onMessage);
    }, []);

    return (
        <EmailEditor
            ref={editor}
            content=""
            placeholder="Write the email message…"
            className="email-editor-frame"
            onReady={(ref) => {
                editor.current = ref;
                editorReady.current = true;
                rememberSelection();
                ref.editor?.on('selectionUpdate', rememberSelection);
                ref.editor?.on('blur', rememberSelection);
                if (hasPendingContent.current) {
                    ref.editor?.commands.setContent(pendingContent.current, { emitUpdate: false });
                    rememberSelection();
                    post({ type: 'email-editor:content-ready' });
                }
                post({ type: 'email-editor:ready' });
            }}
            onUpdate={(ref) => void ref.getEmailHTML().then((html) => post({ type: 'email-editor:update', html }))}
            onUploadImage={(file) =>
                new Promise((resolve, reject) => {
                    const requestId = crypto.randomUUID();
                    uploads.current.set(requestId, { resolve, reject });
                    post({ type: 'email-editor:upload', requestId, file });
                })
            }
        />
    );
}

createRoot(document.getElementById('root')!).render(<EmailEditorFrame />);
