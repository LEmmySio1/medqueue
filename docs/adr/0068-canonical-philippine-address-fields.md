# ADR 0068: Canonical Philippine city or municipality field

## Status

Accepted

## Context

Facility and person records previously stored both `city` and `municipality`, despite the Philippine directory providing one municipality-level record for either kind of locality. This left the forms and API able to show conflicting values.

## Decision

`facilities.city_municipality` and `person.city_municipality` are the sole persisted locality fields. Migrations retain an existing municipality value first, then city, before removing the duplicate columns. Province, city/municipality, and barangay choices come from `ph_provinces`, `ph_municipalities`, and `ph_barangays`; dependent dropdowns only expose valid children.

## Consequences

API payloads and browser view models use `cityMunicipality`. Existing facility barangay text remains part of its street-address display, while facility creation validates all three selected directory records as one hierarchy. Profile edits validate the selected city/municipality against the selected province.
