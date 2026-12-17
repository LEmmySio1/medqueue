import { type ReactNode, useEffect, useRef, useState } from 'react';

type EmailContentEditorProps = {
    html: string;
    onChange: (html: string) => void;
    onUploadImage: (file: File) => Promise<string>;
    onReady?: (insertVariable: (path: string) => void, insertContent: (content: string) => void) => void;
    fillAvailableHeight?: boolean;
    fullWidth?: boolean;
    toolbar?: ReactNode;
};

type EditorMessage =
    | { type: 'email-editor:ready' }
    | { type: 'email-editor:request-content' }
    | { type: 'email-editor:content-ready' }
    | { type: 'email-editor:update'; html: string }
    | { type: 'email-editor:upload'; requestId: string; file: File };

/** Hosts the email-only editor in a CSP-isolated, same-origin sandbox document. */
export default function EmailContentEditor({
    html,
    onChange,
    onUploadImage,
    onReady,
    fillAvailableHeight = false,
    fullWidth = false,
    toolbar,
}: EmailContentEditorProps) {
    const frame = useRef<HTMLIFrameElement>(null);
    const ready = useRef(false);
    const lastEditorHtml = useRef<string | null>(null);
    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;
    const [contentReady, setContentReady] = useState(false);

    const post = (message: object) => frame.current?.contentWindow?.postMessage(message, window.location.origin);

    useEffect(() => {
        if (ready.current && html !== lastEditorHtml.current) {
            post({ type: 'email-editor:set-content', html });
        }
    }, [html]);

    useEffect(() => {
        const onMessage = (event: MessageEvent<EditorMessage>) => {
            if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
            if (event.data.type === 'email-editor:request-content') {
                post({ type: 'email-editor:set-content', html });
                return;
            }
            if (event.data.type === 'email-editor:ready') {
                ready.current = true;
                post({ type: 'email-editor:set-content', html });
                onReadyRef.current?.(
                    (path) => post({ type: 'email-editor:insert-variable', path }),
                    (content) => post({ type: 'email-editor:insert-content', content }),
                );
                return;
            }
            if (event.data.type === 'email-editor:content-ready') {
                setContentReady(true);
                return;
            }
            if (event.data.type === 'email-editor:update') {
                lastEditorHtml.current = event.data.html;
                onChange(event.data.html);
                return;
            }
            if (event.data.type === 'email-editor:upload') {
                const { file, requestId } = event.data;

                void onUploadImage(file)
                    .then((url) => post({ type: 'email-editor:upload-result', requestId, url }))
                    .catch(() => post({ type: 'email-editor:upload-result', requestId, error: true }));
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [html, onChange, onUploadImage]);

    return (
        <div
            className={`${fillAvailableHeight ? 'h-full min-h-0' : 'min-h-[44rem]'} ${fullWidth ? 'email-content-editor-full-width' : ''} relative flex flex-col overflow-hidden rounded-xl border border-[var(--portal-border)] shadow-md`}
            aria-busy={!contentReady}
        >
            {toolbar && (
                <div
                    className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[var(--portal-border)] bg-[var(--portal-surface-raised)] p-2.5"
                    role="toolbar"
                    aria-label="Template variables"
                >
                    {toolbar}
                </div>
            )}
            {/* Trusted first-party editor page. allow-scripts with allow-same-origin gives no isolation (SEC-23); it is kept because the parent posts messages to window.location.origin, which an opaque-origin sandbox would drop. */}
            <iframe
                ref={frame}
                title="Email content editor"
                src="/email-editor.html"
                sandbox="allow-scripts allow-same-origin"
                className={`block w-full flex-1 border-0 bg-white ${fillAvailableHeight ? 'min-h-0' : 'min-h-[44rem]'}`}
            />
            {!contentReady && (
                <div className="absolute inset-0 z-10 grid place-items-center bg-white/90" role="status">
                    <span className="text-sm font-semibold text-slate-600">Loading template content…</span>
                </div>
            )}
        </div>
    );
}
