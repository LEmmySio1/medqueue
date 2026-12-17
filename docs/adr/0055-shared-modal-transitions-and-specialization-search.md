# ADR 0055: Shared modal transitions and specialization-first directory search

**Status:** Accepted

## Context

Every portal uses the shared dialog primitive, and patient, facility, and root search surfaces need a clear way to intentionally find doctors by clinical specialization rather than relying on the broader doctor-name category.

## Decision

The shared web modal owns its open and close transitions, retains keyboard focus behavior, does not dismiss from a backdrop click, and uses a larger named close control. Form callers provide their existing submission state through `isSubmitting`; while true, the footer shows an accessible saving indicator on the left and prevents accidental close actions.

Patient Find Care exposes Doctors, Specializations, and Facilities. Specializations sends the existing privacy-safe doctor directory request with `specializationOnly=true`, so the server matches only `specializations.name` and returns doctor results. The facility Search page offers the same category to authorized facility roles that can search doctors. Root Search maps its Specializations category to the existing root doctors directory with the same explicit flag; it does not consume facility context.

When the Specializations category is active, all three search inputs load and display autocomplete options on focus. Patient and root use the active network specialization catalog; the facility-admin endpoint verifies the active authorized facility and returns only specializations represented by its active assigned doctors. Selecting a suggestion immediately searches that specialization. Arrow keys move the active suggestion, Enter selects it, and Escape closes the list while keeping focus in the search input.

Search groups use a neutral border without a box shadow so the text-entry region stays visually seamless with the surrounding portal surface.

## Consequences

No database migration is required. The API validates the existing search length and role/facility rules before running specialization searches, and validates facility access before returning operational suggestions. Maintain the three-character minimum, show doctor results (not raw catalog records), and verify reduced-motion behavior, Escape dismissal, form saving feedback, and that backdrop clicks leave dialogs open.
