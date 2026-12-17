/**
 * Renders accessible placeholder rows while a data table is loading.
 *
 * @example
 * <tbody aria-busy={loading}>{loading ? <TableSkeletonRows columns={5} /> : rows}</tbody>
 */
export function TableSkeletonRows({ columns, rows = 5 }: { columns: number; rows?: number }) {
    return (
        <>
            <tr className="sr-only" role="status">
                <td colSpan={columns}>Loading table records</td>
            </tr>
            {Array.from({ length: rows }, (_, rowIndex) => (
                <tr key={rowIndex} aria-hidden="true" className="animate-pulse">
                    {Array.from({ length: columns }, (_, columnIndex) => (
                        <td key={columnIndex}>
                            <div
                                className={`h-4 rounded bg-slate-200 ${
                                    columnIndex === columns - 1
                                        ? 'w-16'
                                        : ['w-20', 'w-28', 'w-36', 'w-24'][(rowIndex + columnIndex) % 4]
                                }`}
                            />
                        </td>
                    ))}
                </tr>
            ))}
        </>
    );
}
