import { Pagination } from '../../../shared/components';
import type { useRootDirectoryRecords } from './rootDirectoryData.ts';

/** Shares bounded page-number navigation across root directory lists. */
export default function RootPagination({ directory }: { directory: ReturnType<typeof useRootDirectoryRecords> }) {
    return (
        <div>
            <Pagination
                page={directory.page}
                totalPages={directory.data.totalPages}
                onPageChange={directory.setPage}
                totalLabel={`${directory.data.total} total records`}
            />
        </div>
    );
}
