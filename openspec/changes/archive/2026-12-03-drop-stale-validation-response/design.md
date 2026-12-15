## Context

- `performValidationAnalysis`
  (`apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:56-109`)
  awaits `validatePolygons(data, selectedCountry)` (line 65), then calls
  `setPolygonsValidationResults(response)` and `router.push("/polygons-validation")` (lines 68-69)
  with no staleness check. The parser step right before it already guards its own response with
  `mountedRef` and `readFlowGeneration()` (lines 46-53, 141) and re-reads the country with
  `readSelectedCountry()` (line 145).
- While it waits, the page renders `LoadingScreen` (lines 197-200), a card in the page body: the
  header with `CountryMenu` stays usable (`apps/web/src/app/[locale]/layout.tsx:72`,
  `apps/web/src/components/reusable/Header/index.tsx:52`). So the race is reachable from the UI.
- `useCountryChange` (`apps/web/src/hooks/useCountryChange.ts:46-88`) sets the farms' country,
  clears the validation results (line 63) and writes the new country (line 73). It shows its
  notice only when results existed (lines 56, 74-78); during this upload they are already null
  (`PolygonsValidationUploadDataPageContent.tsx:151`), so today the user sees nothing.
- `setSelectedCountry` is `writeSelectedCountry` (`apps/web/src/context/DataContext.tsx:751`),
  a synchronous store write, so `readSelectedCountry()` (`DataContext.tsx:163-169`) sees the new
  country as soon as the change happens. `readFlowGeneration()` (`DataContext.tsx:160-161`) goes up
  on every reset (`DataContext.tsx:408`).
- The analysis reuses stored validation results (`TerritorialAnalysisLayersPageContent.tsx:289-291`).

## Goals / Non-Goals

**Goals:** a validation response computed for a previous country, or for a flow that was started
over, is never stored; the user is told to validate again.

**Non-Goals:** automatic re-validation, locking the menu, the leave-the-page case, the analysis page.

## Decisions

1. **Snapshot and compare.** Before the request, capture `country = selectedCountry` and
   `generation = readFlowGeneration()`. After it resolves, the response is stale when
   `readSelectedCountry() !== country` or `readFlowGeneration() !== generation`. A stale response
   is not stored and does not navigate; `performValidationAnalysis` returns `false` (so the
   caller keeps `pendingValidations`, which a retry under the new country reuses, lines 156-158).
   - Rejected: compare against the `selectedCountry` of the closure. It is the value of the render
     that started the request, which is exactly the stale one.
   - Rejected: an `AbortController` on `validatePolygons`. It needs an API-module change, and a
     response can still race the abort; the comparison is needed anyway.
2. **What the user sees.** On a country change the page turns its loading off (when still mounted)
   and shows the existing info notice `common:countrySelection.validationCleared` with the new
   country's name (`getCountryName`, as `useCountryChange.ts:75` does), then stays on the upload
   page with the farms. On a flow reset it only turns loading off (when still mounted), without a
   notice: the reset already moved the user.
   - Rejected: re-validating automatically under the new country (Non-goals; open to the user at
     Puerta 1).

## API contract / data shape / cross-stack wiring

N/A: a web-only guard; no route, model, locale key or `NEXT_PUBLIC_*` change.

## Hazards (Step 2b)

- `PolygonsValidationUploadDataPageContent.tsx`: the "retry keeps the manual validation" flow
  depends on `performValidationAnalysis` returning `false` without clearing `pendingValidations`
  (test "shows no earlier results on the new farms when the validation fails…",
  `PolygonsValidationUploadDataPageContent.test.tsx:189`). The stale branch must keep that
  contract. The country-change-discards-validation behaviour comes from EUDR-11 (#224) and the
  fix `fix/eudr-country-change-back-to-upload`.
- `PolygonsValidationUploadDataPageContent.test.tsx`: the harness fixes `selectedCountry: "CO"` in
  `makeDataContext` (lines 84-99); the test changes the country through the store
  (`sessionStorage` key `monbo.selectedCountry`, `DataContext.tsx:139`) and must restore it after.

## Risks / Trade-offs

- [The user changes the country and back to the same one before the response] → the response is
  kept: it was computed for the country now selected, so it is correct.

## Signal tracing

N/A: no new signal; the notice reused is the one `useCountryChange` already shows.
