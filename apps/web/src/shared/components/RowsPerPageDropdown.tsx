import SearchableDropdown from './SearchableDropdown';

const ROW_OPTIONS = [20, 50, 100].map((rows) => ({ value: String(rows), label: `${rows} Rows` }));

/** Rows-per-page chooser for list footers, built on the shared searchable dropdown. */
export default function RowsPerPageDropdown({ value, onChange }: { value: number; onChange: (rows: number) => void }) {
    return (
        <div className="w-32">
            <SearchableDropdown
                options={ROW_OPTIONS}
                value={String(value)}
                onChange={(next) => onChange(Number(next))}
                placeholder="Rows per page"
                ariaLabel="Rows Per Page"
                searchPlaceholder="Search"
                placement="up"
                triggerClassName="!py-1 !text-xs"
            />
        </div>
    );
}
