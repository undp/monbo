## Why

Stage 1's upload page validates the parsed farms with `await validatePolygons(data, selectedCountry)`
and then stores the response (`PolygonsValidationUploadDataPageContent.tsx:63-69`) without checking
that the country is still the one it validated. The header's country menu stays usable during the
loading screen, so a user can switch country while the request is in flight: `useCountryChange`
clears the validation, and then the old response lands and is kept. The analysis reuses stored
validation results instead of validating again
(`TerritorialAnalysisLayersPageContent.tsx:289-291`), so the previous country's alerts reach the
analysis and the PDF report. Finding 2 of the review of the integration PR #226.

## What Changes

- A validation response is dropped when, by the time it arrives, the selected country changed or
  the flow was started over. The page leaves its loading screen, stays on the upload page with the
  farms kept, and (country change) shows the existing notice that the validation was cleared and
  the polygons have to be validated again under the new country.
- The `country-selection` requirement says that an in-flight polygon validation, not only an
  analysis, does not publish results for the previous country.

## Non-goals

- Re-validating automatically under the new country.
- Locking the country menu while a page is loading.
- Leaving the page during the validation (the response still navigates to the results, as today).
- The analysis page, which already drops stale responses (`isCurrent()`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `country-selection`: "Changing the country before an analysis" also covers an in-flight polygon
  validation.

## Impact

- `apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` and
  its test. No API, contract, locale or `NEXT_PUBLIC_*` change (the notice reuses
  `common:countrySelection.validationCleared`).
