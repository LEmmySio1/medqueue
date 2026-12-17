import type { ReactNode } from 'react';

type MarkdownContentProps = {
    value: string;
    className?: string;
};

type InlineToken = {
    text: string;
    strong?: boolean;
    emphasis?: boolean;
    code?: boolean;
};

function inlineMarkdown(value: string): InlineToken[] {
    const tokens: InlineToken[] = [];
    const expression = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    let cursor = 0;

    for (const match of value.matchAll(expression)) {
        if (match.index! > cursor) tokens.push({ text: value.slice(cursor, match.index) });
        const token = match[0];
        tokens.push({
            text: token.startsWith('**') ? token.slice(2, -2) : token.slice(1, -1),
            strong: token.startsWith('**'),
            emphasis: token.startsWith('*') && !token.startsWith('**'),
            code: token.startsWith('`'),
        });
        cursor = match.index! + token.length;
    }
    if (cursor < value.length) tokens.push({ text: value.slice(cursor) });
    return tokens;
}

function renderInline(value: string): ReactNode[] {
    return inlineMarkdown(value).map((token, index) => {
        if (token.strong) return <strong key={index}>{token.text}</strong>;
        if (token.emphasis) return <em key={index}>{token.text}</em>;
        if (token.code)
            return (
                <code key={index} className="rounded bg-slate-100 px-1 py-0.5 text-[0.85em] text-teal-900">
                    {token.text}
                </code>
            );
        return <span key={index}>{token.text}</span>;
    });
}

/** Renders clinician-authored Markdown as safe semantic HTML without accepting raw HTML. */
export function MarkdownContent({ value, className }: MarkdownContentProps) {
    return (
        <div className={`space-y-2 text-sm leading-6 text-slate-800${className ? ` ${className}` : ''}`}>
            {value.split('\n').map((line, index) => {
                if (line.startsWith('### '))
                    return (
                        <h5 key={index} className="font-extrabold text-teal-950">
                            {renderInline(line.slice(4))}
                        </h5>
                    );
                if (line.startsWith('## '))
                    return (
                        <h4 key={index} className="text-base font-extrabold text-teal-950">
                            {renderInline(line.slice(3))}
                        </h4>
                    );
                if (line.startsWith('# '))
                    return (
                        <h3 key={index} className="text-lg font-extrabold text-teal-950">
                            {renderInline(line.slice(2))}
                        </h3>
                    );
                if (line.startsWith('- '))
                    return (
                        <ul key={index} className="list-disc pl-5">
                            <li>{renderInline(line.slice(2))}</li>
                        </ul>
                    );
                if (/^\d+\. /.test(line))
                    return (
                        <ol key={index} className="list-decimal pl-5">
                            <li>{renderInline(line.replace(/^\d+\. /, ''))}</li>
                        </ol>
                    );
                if (line.startsWith('> '))
                    return (
                        <blockquote key={index} className="border-l-2 border-teal-300 pl-3 italic text-slate-600">
                            {renderInline(line.slice(2))}
                        </blockquote>
                    );
                return line ? (
                    <p key={index}>{renderInline(line)}</p>
                ) : (
                    <div key={index} className="h-2" aria-hidden="true" />
                );
            })}
        </div>
    );
}
