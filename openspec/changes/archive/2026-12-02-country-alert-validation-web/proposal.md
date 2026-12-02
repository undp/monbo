## Why

`validate-farm-country-api` makes the API return `countryAlerts` when a farm lies outside its declared country or across a border (EUDR-11, undp/monbo#203). The web neither sends the declared country nor shows the alert, so module 1 still says nothing about F08 or F09.

## What Changes

- The web sends each farm's `country` to `POST /polygons_validation/validate`, from stage 1 and from the direct-entry analysis alike.
- Each farm's row in the validation results shows its country alert under its status, in amber: "Fuera del país declarado (PE)", "Fuera del país declarado (ningún país)" or "Cruza la frontera (CO, EC)", with "Límite aproximado (Natural Earth 1:50m)" as its tooltip.
- The alert changes nothing else: the farm's status, tab, summary cards, filters, manual validation and analysis eligibility stay as the API's `farmResults` and `inconsistencies` say (answer 2(a) of 2026-12-02).
- Removing a farm from the results drops its alert with it.
- The `/documentation` validation section explains the alert inside its collapsible details (outside the 1,400-word cap, which counts closed details only).
- Test fixtures that build a validation response gain `countryAlerts: []`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `validation-results`: a farm's row shows its country alert.
- `methodology-documentation`: the validation section explains the country alert.

## Non-goals

- A summary card, tab, filter or search on country alerts.
- Showing the alert in the farm's detail modal, the downloaded data or the map.
- Any manual validation of an alert: it is never something to clear.
- The report: `country-alert-report`.

## Impact

Web only: `src/api/polygonValidation.ts`, `src/interfaces/PolygonValidation.ts`, a new `src/utils/countryAlerts.ts`, `src/utils/validationResults.ts`, `src/components/page/polygonsValidation/ValidationResultsTable.tsx`, `src/locales/{es,en}/polygonValidation.json`, `src/content/documentation/{es,en}/validation.md`, and the test fixtures that build `ValidateFarmsResponse`.
