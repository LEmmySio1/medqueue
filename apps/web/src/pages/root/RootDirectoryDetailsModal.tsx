import Modal from '../../shared/components/Modal';
import { humanizeRecordKey, RecordDetailGrid, RecordDetailSection, UserAvatar } from '../../shared/components';
import { session } from '../../api';
import type { RootDirectoryRow } from './shared/rootDirectoryData.ts';
import { displayRootDirectoryCellValue } from './shared/displayRootDirectoryCellValue.ts';

/** Shows a root directory record using the shared clinical record detail treatment. */
export default function RootDirectoryDetailsModal({
    record,
    title,
    onClose,
}: {
    /**
     * Represents record.
     * @type {RootDirectoryRow}
     * @example
     * record: undefined
     */

    record: RootDirectoryRow;

    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents on Close.
     * @type {() => void}
     * @example
     * onClose: undefined
     */

    onClose: () => void;
}) {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();

    /**
     * Stores name for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const name = value;
     */

    const name = String(
        record.name ?? record.displayName ?? `${record.firstName ?? ''} ${record.lastName ?? ''}`.trim(),
    );

    return (
        <Modal title={name || `${title} Details`} onClose={onClose}>
            <RecordDetailSection eyebrow={`${title} · Network Record`}>
                <RecordDetailGrid
                    items={Object.entries(record).map(([key, value]) => ({
                        label: key === 'avatarUrl' || key === 'avatar_url' ? 'Photo' : humanizeRecordKey(key),
                        value:
                            (key === 'avatarUrl' || key === 'avatar_url') && typeof value === 'string' ? (
                                <UserAvatar avatarUrl={value} name={name || 'User'} size="md" token={current?.token} />
                            ) : (
                                displayRootDirectoryCellValue(key, value)
                            ),
                        emphasis: 'standard',
                    }))}
                />
            </RecordDetailSection>
        </Modal>
    );
}
