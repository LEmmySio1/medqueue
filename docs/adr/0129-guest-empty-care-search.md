# ADR 0129: Guest facility discovery without a keyword

## Decision

Reuse the patient/public care search component and the existing public directory endpoint. Guest Find Care selects Facilities and loads the initial list when the page opens. Empty or whitespace-only guest submissions return to the same list. Non-empty keywords keep the selected category and require at least three characters. Both public and patient facility searches include active facilities without active clinicians, returning empty doctor and specialization fields for those facilities.

Patient Find Care also selects Facilities and loads its initial list on open, using the authenticated patient directory and existing booking modal. Blank patient searches continue to browse the selected category.

## Consequences

Guests and patients can discover care without knowing a facility name. Public API validation accepts empty keywords while retaining its field allowlist, active-facility eligibility, alphabetical ordering, and 50-result limit. No migration is required.
