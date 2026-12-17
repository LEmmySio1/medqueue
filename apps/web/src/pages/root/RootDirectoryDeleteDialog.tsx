import { useEffect, useState } from 'react';
import { request, session } from '../../api.ts';
import { ConfirmDialog } from '../../shared/components';
import type { RootDirectoryRow } from './shared/rootDirectoryData.ts';

type DirectoryKind = 'users' | 'patients' | 'doctors' | 'nurses' | 'staff';

const recordName = (record: RootDirectoryRow) => {
    const name = String(
        record.displayName ?? record.name ?? `${String(record.firstName ?? '')} ${String(record.lastName ?? '')}`,
    ).trim();
    return name || 'this record';
};

/** Confirms retirement of a root-visible account and refreshes its directory after completion. */
export default function RootDirectoryDeleteDialog({
    kind,
    record,
    onClose,
    onDeleted,
}: {
    kind: DirectoryKind;
    record: RootDirectoryRow | null;
    onClose: () => void;
    onDeleted: () => void;
}) {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    useEffect(() => {
        setCurrentPassword('');
        setError('');
    }, [record?.id]);
    if (!record) return null;
    const label = recordName(record);
    const retire = async () => {
        if (deleting) return;
        try {
            setDeleting(true);
            setError('');
            await request(`/root/${kind}/${record.id}`, {
                method: 'DELETE',
                token: session()?.token,
                body: { currentPassword },
            });
            onDeleted();
            onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to retire this account.');
        } finally {
            setDeleting(false);
        }
    };
    return (
        <ConfirmDialog
            isOpen
            title="Retire account?"
            description={`${label} will be retired and their account will be set to inactive. Historical records remain available for authorized audit use.`}
            confirmLabel={deleting ? 'Retiring…' : 'Retire account'}
            tone="danger"
            icon="!"
            onCancel={onClose}
            onConfirm={retire}
            confirmDisabled={deleting || !currentPassword}
        >
            {error && (
                <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
                    {error}
                </p>
            )}
            <label className="mt-4 block text-sm font-bold text-slate-800">
                Current root password
                <input
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    className="mt-1.5 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-800/10"
                    aria-describedby="retire-password-help"
                />
            </label>
            <p id="retire-password-help" className="mt-1.5 text-sm text-slate-600">
                Confirm your password to retire this account.
            </p>
        </ConfirmDialog>
    );
}
