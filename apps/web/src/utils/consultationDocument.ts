import type { JSONContent } from '@tiptap/react';

/** Recognizes a saved consultation document. @example parseConsultationDocument('{"type":"doc"}') */
export function parseConsultationDocument(value: string): JSONContent | null {
    try {
        const document = JSON.parse(value) as JSONContent | null;
        return document?.type === 'doc' ? document : null;
    } catch {
        return null;
    }
}
