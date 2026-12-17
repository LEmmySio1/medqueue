import { useEffect, useState } from 'react';
import { request, session } from '../../api.ts';
import { ConfirmDialog } from '../../shared/components';
import type { RootDirectoryRow } from './shared/rootDirectoryData.ts';

type DirectoryKind = 'users' | 'patients' | 'doctors' | 'nurses' | 'staff';

const recordName = (record: RootDirectoryRow) => {
    const name = String(
        record.displayName ?? record.name ?? `${String(record.firstName ?? '')} ${String(record.lastName ?? '')}`,
    ).trim();
    return name || 'this user';
};

/** Confirms access restoration for a retired root-directory account. @example <RootDirectoryRestoreDialog kind="users" record={row} onClose={close} onRestored={refresh} /> */
export default function RootDirectoryRestoreDialog({
    kind,
    record,
    onClose,
    onRestored,
}: {
    kind: DirectoryKind;
    record: RootDirectoryRow | null;
    onClose: () => void;
    onRestored: () => void;
}) {
    const [restoring, setRestoring] = useState(false);
    const [error, setError] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    useEffect(() => {
        setCurrentPassword('');
        setError('');
    }, [record?.id]);
    if (!record) return null;
    const restore = async () => {
        if (restoring) return;
        try {
            setRestoring(true);
            setError('');
            await request(`/root/${kind}/${record.id}/restore`, {
                method: 'POST',
                token: session()?.token,
                body: { currentPassword },
            });
            onRestored();
            onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to restore this account.');
        } finally {
            setRestoring(false);
        }
    };
    return (
        <ConfirmDialog
            isOpen
            title="Restore account access?"
            description={`You are about to restore access to ${recordName(record)}. They will be able to sign in again.`}
            confirmLabel={restoring ? 'Restoring…' : 'Restore access'}
            tone="success"
            icon="!"
            onCancel={onClose}
            onConfirm={restore}
            confirmDisabled={restoring || !currentPassword}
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
                    aria-describedby="restore-password-help"
                />
            </label>
            <p id="restore-password-help" className="mt-1.5 text-sm text-slate-600">
                Confirm your password to restore this user’s access.
            </p>
        </ConfirmDialog>
    );
}
