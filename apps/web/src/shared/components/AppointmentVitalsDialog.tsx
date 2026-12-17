import { useId, useState, type FormEvent } from 'react';
import { ConfirmDialog, Notice } from './index';
import Modal from './Modal';
import { actionButtonClass } from './actionButtonClass';
import type { AppointmentVitals } from '../../api';
import { previousAllergiesLabel } from '../../utils/previousAllergies';
import { validateVitals } from '../../utils/vitalsValidation';

const vitalFields = [
    ['heartRate', 'Heart rate', 'bpm', 'number'],
    ['bloodPressure', 'Blood pressure', 'e.g. 120/80', 'text'],
    ['bloodOxygenLevel', 'Oxygen saturation', '%', 'number'],
    ['temperature', 'Temperature', '°C', 'number'],
    ['weight', 'Weight', 'kg', 'number'],
    ['bloodGlucose', 'Blood glucose', 'mg/dL', 'text'],
] as const;

/** Records or corrects appointment vitals in the shared clinical form. @example <AppointmentVitalsDialog selected={visit} onSave={save} onClose={close} /> */
export default function AppointmentVitalsDialog({
    selected,
    onSave,
    onClose,
}: {
    selected: AppointmentVitals & { patientName?: string };
    onSave: (values: Record<string, FormDataEntryValue>) => Promise<void>;
    onClose: () => void;
}) {
    const formId = useId();
    const [pendingUpdate, setPendingUpdate] = useState<FormData | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const save = async (values: FormData) => {
        if (saving) return;
        setSaving(true);
        setError('');
        try {
            await onSave(Object.fromEntries(values));
            onClose();
        } catch (reason) {
            setPendingUpdate(null);
            setError(reason instanceof Error ? reason.message : 'Unable to save patient vitals.');
        } finally {
            setSaving(false);
        }
    };
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const invalid = validateVitals(Object.fromEntries(values));
        setFieldErrors(invalid);
        if (Object.keys(invalid).length) return;
        if (selected.hasRecordedVitals) {
            setPendingUpdate(values);
            return;
        }
        void save(values);
    };
    return (
        <>
            <Modal
                title={selected.patientName ? `Vitals · ${selected.patientName}` : 'Vital signs'}
                onClose={() => !saving && onClose()}
                isSubmitting={saving}
                footerActions={
                    <button type="submit" form={formId} disabled={saving} className={actionButtonClass('primary')}>
                        {saving ? 'Saving…' : selected.hasRecordedVitals ? 'Update' : 'Save'}
                    </button>
                }
            >
                {error && <Notice tone="danger">{error}</Notice>}
                <form
                    id={formId}
                    className="grid gap-4 sm:grid-cols-2 [&_input[type=number]]:[appearance:textfield] [&_input[type=number]::-webkit-inner-spin-button]:appearance-none [&_input[type=number]::-webkit-outer-spin-button]:appearance-none"
                    onSubmit={submit}
                    noValidate
                >
                    {vitalFields.map(([name, label, placeholder, type]) => (
                        <label key={name} className="text-sm font-bold text-slate-800">
                            {label}
                            <input
                                name={name}
                                type={type}
                                disabled={saving}
                                step={name === 'weight' || name === 'temperature' ? 'any' : undefined}
                                inputMode={
                                    name === 'weight' || name === 'temperature'
                                        ? 'decimal'
                                        : type === 'number'
                                          ? 'numeric'
                                          : undefined
                                }
                                aria-invalid={fieldErrors[name] ? true : undefined}
                                aria-describedby={fieldErrors[name] ? `${formId}-${name}-error` : undefined}
                                defaultValue={selected[name] ?? ''}
                                placeholder={placeholder}
                                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal"
                            />
                            {fieldErrors[name] && (
                                <span
                                    id={`${formId}-${name}-error`}
                                    role="alert"
                                    className="mt-1 block text-xs font-semibold text-red-700"
                                >
                                    {fieldErrors[name]}
                                </span>
                            )}
                        </label>
                    ))}
                    {selected.previousAllergies && (
                        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-700 sm:col-span-2">
                            <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                                {previousAllergiesLabel(selected.previousAllergies)} (reference only, not copied)
                            </span>
                            {selected.previousAllergies.text}
                        </p>
                    )}
                    <label className="sm:col-span-2 text-sm font-bold text-slate-800">
                        Allergies or sensitivities
                        <textarea
                            name="allergies"
                            disabled={saving}
                            defaultValue={selected.allergies ?? ''}
                            className="mt-1 min-h-20 w-full rounded-lg border border-slate-300 p-3 font-normal"
                        />
                    </label>
                </form>
            </Modal>
            <ConfirmDialog
                isOpen={!!pendingUpdate}
                title="Update Vitals?"
                description="This will change the patient’s recorded vital signs. Review the clinical details before updating."
                confirmLabel={saving ? 'Updating…' : 'Update'}
                tone="warning"
                icon="!"
                confirmDisabled={saving}
                onCancel={() => setPendingUpdate(null)}
                onConfirm={() => pendingUpdate && void save(pendingUpdate)}
            />
        </>
    );
}
