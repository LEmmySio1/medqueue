# 0123: Patient directory doctor eligibility

## Status

Accepted

## Context

Patient-facing facility results and booking choices must not lead to facilities without an active doctor. Previously, the booking modal inferred doctors from future schedule slots, which hid valid facility doctor assignments when no slot was returned.

## Decision

Patient and public facility directory results, the patient network, and the patient booking facility selector include only active facilities with at least one active doctor assignment whose user account is active. The booking modal retrieves assigned doctors separately from availability; schedule selection remains the source of bookable times.

## Consequences

Patients can see the assigned clinician at an eligible facility even when that clinician has no currently available schedule. They cannot submit an appointment until a schedule is selected, preserving existing appointment validation.

A later decision allows Find Care facility search to include active facilities without active clinicians. See [ADR 0129](0129-guest-empty-care-search.md).

Booking validation prompts for the first missing selection in order: facility, doctor, then available time. The shared modal describes preselected values without naming the page that opened it.
