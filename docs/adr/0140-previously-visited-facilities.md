# ADR 0140: Previously visited facilities

## Decision

Patient Find Care offers a shortcut to up to five bookable facilities from the signed-in patient’s completed appointments. Group visits by facility and sort by the most recent appointment date. Use the booking directory’s eligibility rules and open the existing facility profile or prefilled booking form.

## Consequences

The patient-only endpoint returns facility IDs and names with a no-store cache policy. The section is absent when there are no eligible completed visits. The feature uses existing appointment data and requires no migration or browsing history.
