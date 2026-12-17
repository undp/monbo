## Why

A farm whose geometry is wrong still reaches the deforestation analysis. The stage 2 page always
sends every loaded farm to `POST /layer_analysis/analyze`, whatever subset the user picked: the
subset only hides farms afterwards (`apps/web/src/hooks/useVisibleDataForAnalysisPage.tsx:21-33`).
With "Todos", a self-intersecting farm shows "Sin dato" (area -1 → `value: null`; case F10 of the
EUDR review). When stage 2 is entered directly, nothing is validated, so a bad geometry is never
even detected. EUDR-8 (undp/monbo#200) requires that a farm with a geometry error is never analysed.

## What Changes

- A farm with a geometry error (any validation inconsistency other than `overlap`: today
  `invalid_geometry`, `empty_polygon` and `polygon_with_holes`) is never sent to the analysis.
- The "Todos" subset stays (decision 2a, 2026-11-26) and means every farm that can be analysed:
  the valid ones, the ones validated manually and the overlapping ones, never a geometry error.
  The banner counts it that way and names the farms left out for their geometry.
- On a direct entry to stage 2 (no validation), "Analizar" first validates the farms and excludes
  the geometry errors (decision 4a). Overlaps are ignored there, as today, and the validation is
  not kept as the stage 1 results.
- The analysis records which farms it left out and why (`excludedFarms`), with the results. The
  results page and the report show only the analysed farms; the report lists the excluded ones in
  `list-excluded-farms-in-report`.
- If every farm is excluded, no analysis is requested and the page says why.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the subset choice, the direct entry and the analysis request exclude
  farms with a geometry error, and the analysis keeps the excluded farms with their reason.

`deforestation-analysis` is not modified: the API keeps answering `None` for a farm it can't
measure, as a defence for any caller; the web simply stops sending such farms.

## Impact

- Web only: `context/DataContext.tsx`, a new `utils/analysisExclusions.ts`,
  `components/page/territorialAnalysis/{TerritorialAnalysisLayersPageContent,SubsetBanner}.tsx`,
  `hooks/useVisibleDataForAnalysisPage.tsx`, `api/polygonValidation.ts`, the
  `territorialAnalysis` locales, and their tests.
- API: none. A direct entry now makes one extra `POST /polygons_validation/validate` per
  analysis, tagged with the `deforestation-analysis` module in its usage headers.
- Users: with "Todos", farms with a geometry error disappear from the results instead of showing
  "Sin dato"; the banner says so before the analysis.
