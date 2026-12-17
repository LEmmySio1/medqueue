import { useState, type FormEvent } from 'react';
import { ApiRequestError, request } from '../../api';
import HumanVerification from '../../shared/components/HumanVerification';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

type ContactFields = { name: string; email: string; subject: string; message: string };
const emptyFields: ContactFields = { name: '', email: '', subject: '', message: '' };

/** Lets visitors send a privacy-conscious support request to the server-configured support mailbox. @example <Contact /> */
export default function Contact() {
    const [fields, setFields] = useState<ContactFields>(emptyFields);
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [captcha, setCaptcha] = useState({ token: '', answer: '' });
    // Challenges are single-use: remount the widget after every submit to fetch a fresh one.
    const [captchaRound, setCaptchaRound] = useState(0);
    const update = (key: keyof ContactFields, value: string) => {
        setFields((current) => ({ ...current, [key]: value }));
        setNotice('');
    };
    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const website = String(new FormData(event.currentTarget).get('website') ?? '');
        if (!captcha.token || !captcha.answer.trim()) {
            setNotice('Complete the human verification before sending your message.');
            return;
        }
        setSaving(true);
        setNotice('');
        try {
            const result = await request<{ message: string }>('/public/contact', {
                method: 'POST',
                body: { ...fields, website, captchaToken: captcha.token, captchaAnswer: captcha.answer },
            });
            setFields(emptyFields);
            setCaptcha({ token: '', answer: '' });
            setNotice(result.message);
        } catch (error) {
            setNotice(
                error instanceof ApiRequestError ? error.message : 'We could not send your message. Please try again.',
            );
        } finally {
            setCaptchaRound((round) => round + 1);
            setSaving(false);
        }
    };
    return (
        <PublicPortalLayout>
            <main className="mx-auto grid w-full max-w-7xl flex-1 gap-10 px-6 py-12 sm:py-16 lg:grid-cols-[.8fr_1.2fr] lg:px-12">
                <section>
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Contact us</p>
                    <h1 className="mt-3 text-balance text-4xl font-extrabold leading-tight text-teal-950 sm:text-5xl">
                        How can we help?
                    </h1>
                    <p className="mt-5 max-w-xl text-lg leading-8 text-slate-700">
                        Send a question about using MedQueue Flow and our support team will reply to the email address
                        you provide.
                    </p>
                    <div className="mt-8 border-l-4 border-amber-400 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                        Do not include medical details, passwords, appointment references, or other sensitive personal
                        information in this form. For urgent care, contact local emergency services.
                    </div>
                </section>
                <section className="self-start rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-[0_1.5rem_3rem_rgba(15,118,110,.08)] sm:p-8">
                    <form noValidate onSubmit={submit} className="grid gap-5">
                        <label className="sr-only" aria-hidden="true">
                            Website
                            <input tabIndex={-1} autoComplete="off" name="website" />
                        </label>
                        <label className="text-sm font-bold text-slate-800">
                            Name
                            <input
                                required
                                maxLength={100}
                                value={fields.name}
                                onChange={(event) => update('name', event.target.value)}
                                className="mt-1.5 w-full rounded border border-slate-300 px-3 py-2.5"
                            />
                        </label>
                        <label className="text-sm font-bold text-slate-800">
                            Email address
                            <input
                                required
                                type="email"
                                maxLength={254}
                                value={fields.email}
                                onChange={(event) => update('email', event.target.value)}
                                className="mt-1.5 w-full rounded border border-slate-300 px-3 py-2.5"
                            />
                        </label>
                        <label className="text-sm font-bold text-slate-800">
                            Subject
                            <input
                                required
                                maxLength={160}
                                value={fields.subject}
                                onChange={(event) => update('subject', event.target.value)}
                                className="mt-1.5 w-full rounded border border-slate-300 px-3 py-2.5"
                            />
                        </label>
                        <label className="text-sm font-bold text-slate-800">
                            Message
                            <textarea
                                required
                                maxLength={5000}
                                rows={6}
                                value={fields.message}
                                onChange={(event) => update('message', event.target.value)}
                                className="mt-1.5 w-full rounded border border-slate-300 px-3 py-2.5"
                            />
                        </label>
                        <HumanVerification key={captchaRound} onChange={setCaptcha} />
                        {notice && (
                            <p
                                role="status"
                                aria-live="polite"
                                className={`rounded border p-3 text-sm ${notice.includes('sent') ? 'border-teal-200 bg-teal-50 text-teal-800' : 'border-red-200 bg-red-50 text-red-700'}`}
                            >
                                {notice}
                            </p>
                        )}
                        <button
                            type="submit"
                            disabled={saving}
                            className="justify-self-start rounded bg-clinical px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {saving ? 'Sending message…' : 'Send message'}
                        </button>
                    </form>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
