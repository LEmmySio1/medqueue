# 0083: Patient shared files and consolidated root clinical directory

## Decision

Patients receive a download-only Shared Files portal page. The API returns only active files with an explicit permission row for the authenticated patient. The patient UI presents a count-aware care-documents header and responsive file-type-aware rows with a per-file pending download state; it does not expose uploads, sharing controls, storage paths, or other recipients. Facility users may grant access only to patient accounts with a non-deleted appointment at their active authorized facility; root users may grant access to any other active network account. Granting or revoking access emits a privacy-minimized inbox notification.

The patient portal applies a shared clinical workspace treatment only within its own shell: a sticky header, primary navigation anchored directly beneath it, care-oriented page headers, responsive cards, and reduced-motion-safe hover treatment. Find Care adds a short booking orientation beside its search workspace, while the appointments register retains its existing filters, statuses, and cancellation controls. Profile and account pages inherit the same presentation without changing their validation, account-security, or privacy behavior. Shared Files filters already-authorized documents in the browser by filename or MIME type; the search does not issue a broader request or disclose unshared file metadata. The treatment is presentation-only and does not alter public, facility, or root portal layouts.

The patient primary navigation contains Find Care, Appointments, Shared Files, and the notification inbox bell, with the bell immediately after Shared Files. The bell sits outside the horizontally scrollable link list so its inbox popover layers above the navigation and is not clipped. My Profile and Account Settings remain personal account actions in the shared avatar menu rather than primary navigation destinations.

The root sidebar groups Doctors and Nurses under Clinicians, while Specializations remains a separate destination. The facility operations sidebar uses the same Doctors and Nurses tab workspace for administrators. The shared accessible tab controls switch between the existing directory surfaces without relaxing root-only or facility-scoped route protection.

## Consequences

File metadata and notification copy remain non-clinical, and download authorization stays server-enforced. Patient users cannot upload, delete, share, or enumerate any file beyond their explicit grants.
