export type AppointmentOutcomeInput = { diagnosis: string; prescription: string };

const maximumLength = 5000;

const allowedNodes = new Set([
    'doc',
    'paragraph',
    'heading',
    'bulletList',
    'orderedList',
    'listItem',
    'blockquote',
    'text',
    'hardBreak',
]);
const allowedMarks = new Set(['bold', 'italic']);

function structuredClinicalText(value: string): string | undefined {
    if (!value.startsWith('{')) return value.trim();
    try {
        const document = JSON.parse(value) as unknown;
        const text: string[] = [];
        const visit = (node: unknown): boolean => {
            if (!node || typeof node !== 'object') return false;
            const candidate = node as {
                type?: unknown;
                text?: unknown;
                content?: unknown;
                marks?: unknown;
                attrs?: unknown;
            };
            if (typeof candidate.type !== 'string' || !allowedNodes.has(candidate.type)) return false;
            if (candidate.type === 'text') {
                if (typeof candidate.text !== 'string') return false;
                text.push(candidate.text);
            } else if (candidate.text !== undefined) return false;
            if (candidate.attrs !== undefined) {
                const attributes = candidate.attrs as Record<string, unknown>;
                const validHeading =
                    candidate.type === 'heading' &&
                    Object.keys(attributes).length === 1 &&
                    [1, 2, 3, 4, 5, 6].includes(attributes.level as number);
                const validOrderedList =
                    candidate.type === 'orderedList' &&
                    Object.keys(attributes).every((key) => key === 'start' || key === 'type') &&
                    (attributes.start === undefined ||
                        (Number.isInteger(attributes.start) && (attributes.start as number) > 0)) &&
                    (attributes.type === undefined || attributes.type === null || typeof attributes.type === 'string');
                if (!validHeading && !validOrderedList) return false;
            }
            if (candidate.marks !== undefined) {
                if (
                    !Array.isArray(candidate.marks) ||
                    candidate.marks.some(
                        (mark) =>
                            !mark ||
                            typeof mark !== 'object' ||
                            !allowedMarks.has((mark as { type?: unknown }).type as string) ||
                            Object.keys(mark).some((key) => key !== 'type'),
                    )
                )
                    return false;
            }
            return (
                candidate.content === undefined || (Array.isArray(candidate.content) && candidate.content.every(visit))
            );
        };
        return visit(document) && (document as { type?: unknown }).type === 'doc' ? text.join('').trim() : undefined;
    } catch {
        return undefined;
    }
}

/** Validates the clinical outcome fields before persistence. @example const outcome = appointmentOutcomeInput(body); */
export function appointmentOutcomeInput(value: unknown): AppointmentOutcomeInput | undefined {
    if (!value || typeof value !== 'object') return undefined;
    const { diagnosis, prescription } = value as Record<string, unknown>;
    if (typeof diagnosis !== 'string' || typeof prescription !== 'string') return undefined;
    const diagnosisText = structuredClinicalText(diagnosis);
    const prescriptionText = structuredClinicalText(prescription);
    if (diagnosisText === undefined || prescriptionText === undefined) return undefined;
    const normalized = { diagnosis: diagnosis.trim(), prescription: prescription.trim() };
    return diagnosisText.length > 0 &&
        prescriptionText.length > 0 &&
        normalized.diagnosis.length <= maximumLength &&
        normalized.prescription.length <= maximumLength
        ? normalized
        : undefined;
}
