import { useState } from 'react';
import { request, session, templateAssetUrl, uploadManagedFile } from '../../api.ts';
import EmailContentEditor from '../../shared/components/EmailContentEditor.tsx';

const initialMessage = '<p>Write a clear, accessible message.</p>';

/** Composes a conservative HTML email: no scripts, embedded media, or browser-only layout constructs. */
export default function RootSendMail() {
    const [to, setTo] = useState('');
    const [subject, setSubject] = useState('');
    const [html, setHtml] = useState(initialMessage);
    const [notice, setNotice] = useState('');
    const [sending, setSending] = useState(false);
    const send = async (event: React.FormEvent) => {
        event.preventDefault();
        if (sending) return;
        setSending(true);
        try {
            await request('/root/send-mail', {
                method: 'POST',
                token: session()?.token,
                body: { to, subject, html },
            });
            setNotice('Email sent.');
            setTo('');
            setSubject('');
            setHtml(initialMessage);
        } catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Unable to send email.');
        } finally {
            setSending(false);
        }
    };
    return (
        <section className="space-y-6">
            <header className="portal-page-header">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Communications</p>
                    <h1 className="mt-1 text-3xl font-extrabold">Send Mail</h1>
                    <p className="mt-2 text-sm text-slate-600">
                        Send an approved HTML email to any valid email address.
                    </p>
                </div>
            </header>
            <form onSubmit={send} className="w-full space-y-4 rounded border border-slate-200 bg-white p-5 shadow-sm">
                <label className="block text-sm font-bold">
                    Email Recipient
                    <input
                        required
                        type="email"
                        value={to}
                        onChange={(event) => setTo(event.target.value)}
                        className="mt-1 w-full"
                    />
                </label>
                <label className="block text-sm font-bold">
                    Subject
                    <input
                        required
                        value={subject}
                        maxLength={160}
                        onChange={(event) => setSubject(event.target.value)}
                        className="mt-1 w-full"
                    />
                </label>
                <div>
                    <p className="text-sm font-bold">Message</p>
                    <div className="mt-2">
                        <EmailContentEditor
                            html={html}
                            onChange={setHtml}
                            fullWidth
                            onUploadImage={async (file) => {
                                const token = session()?.token;
                                if (!token) throw new Error('Sign in again to upload an email image.');
                                const result = await uploadManagedFile(file, token, 'public', true);
                                return templateAssetUrl(result.data.id);
                            }}
                        />
                    </div>
                </div>
                {notice && (
                    <p role="status" className="text-sm text-teal-800">
                        {notice}
                    </p>
                )}
                <button
                    disabled={sending}
                    className="rounded bg-clinical px-4 py-2 font-bold text-white disabled:opacity-60"
                >
                    {sending ? 'Sending…' : 'Send email'}
                </button>
            </form>
        </section>
    );
}
