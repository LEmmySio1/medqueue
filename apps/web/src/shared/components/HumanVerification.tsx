import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from '../../api';

type Challenge = { token: string; prompt: string };
type HumanVerificationValue = { token: string; answer: string };

/** Renders a compact, server-signed human-verification field for public forms. */
export default function HumanVerification({ onChange }: { onChange: (value: HumanVerificationValue) => void }) {
    const [challenge, setChallenge] = useState<Challenge>();
    const [answer, setAnswer] = useState('');
    const [error, setError] = useState('');
    const onChangeRef = useRef(onChange);
    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    const load = useCallback(async () => {
        setError('');
        setAnswer('');
        onChangeRef.current({ token: '', answer: '' });
        try {
            const result = await request<{ data: Challenge }>('/auth/captcha');
            setChallenge(result.data);
        } catch {
            setError('The security check could not be loaded. Please try again.');
        }
    }, []);
    useEffect(() => {
        const initialLoad = window.setTimeout(() => void load(), 0);
        return () => window.clearTimeout(initialLoad);
    }, [load]);

    return (
        <div className="min-w-0">
            <label className="block text-sm font-bold text-slate-800" htmlFor="captcha-answer">
                Human verification
            </label>
            <div className="mt-1.5 flex h-[42px] overflow-hidden rounded border border-slate-300 bg-white shadow-sm transition focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/15">
                <span
                    className="flex min-w-0 max-w-[55%] items-center truncate border-r border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700"
                    title={challenge?.prompt}
                >
                    {challenge ? challenge.prompt : 'Loading question…'}
                </span>
                <input
                    id="captcha-answer"
                    name="captchaAnswer"
                    required
                    value={answer}
                    disabled={!challenge}
                    inputMode="numeric"
                    placeholder="Answer"
                    aria-describedby={error ? 'human-verification-error' : undefined}
                    onChange={(event) => {
                        setAnswer(event.target.value);
                        onChange({ token: challenge?.token ?? '', answer: event.target.value });
                    }}
                    className="min-w-0 flex-1 border-0 px-3 text-sm outline-none placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-400"
                />
                <button
                    type="button"
                    onClick={() => void load()}
                    aria-label="Get a new verification question"
                    title="Get a new question"
                    className="grid w-10 shrink-0 place-items-center border-l border-teal-100 bg-teal-50 text-lg text-teal-800 transition hover:bg-teal-100 hover:text-teal-950 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
                >
                    <span aria-hidden="true">↻</span>
                </button>
            </div>
            {error && (
                <p id="human-verification-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
