Web only. Depends on `flag-farms-with-holes` (its `GeometryInconsistency` includes
`polygon_with_holes`). Groups 1, 2, 3 and 4 write disjoint files.

Tripwires run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`
using the `--find`/`--replace` pairs below. Fix tripwires must be seen red before the fix.

## 1. Exclusion rule and state

Globs: apps/web/src/utils/analysisExclusions.ts, apps/web/src/utils/analysisExclusions.test.ts, apps/web/src/context/DataContext.tsx, apps/web/src/test/renderWithData.tsx

- [x] 1.1 Tests first in `utils/analysisExclusions.test.ts`: `null` validation → `[]`; a farm with `invalid_geometry`, `empty_polygon` or `polygon_with_holes` is excluded with `{ kind: "geometry", inconsistency }` under both subsets; an overlapping `NOT_VALID` farm is excluded with `{ kind: "overlap" }` only under `"valid"`; a `VALID_MANUALLY` farm is never excluded; a farm with both a geometry error and an overlap is excluded once, for its geometry; the result keeps upload order.
- [x] 1.2 Create `utils/analysisExclusions.ts` with `ExclusionReason`, `ExcludedFarm` and `analysisExclusions(farms, validation, subset)` as in design decision 1, built on `farmValidationViews`, with the overlap branch written `subset === "valid" && view.kind === "overlap"`.
- [x] 1.3 Add `excludedFarms: ExcludedFarm[]` to `territorialAnalysisParams` in `DataContext.tsx` (type, `initialTerritorialAnalysisParams` with `[]`, the default context value) and to `src/test/renderWithData.tsx`.
- [x] 1.4 Falsify: `--find 'subset === "valid" && view.kind === "overlap"' --replace 'view.kind === "overlap"'` turns the "overlap only under valid" test red.

## 2. The analysis request leaves them out

Globs: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx, apps/web/src/api/polygonValidation.ts

- [x] 2.1 Fix tripwire tests first in `TerritorialAnalysisLayersPageContent.test.tsx` (mock `@/api/polygonValidation` as well as `@/api/layerAnalysis`) and see them red: (a) validated farms, F02 with `invalid_geometry`, subset "all" → `analyzeLayers` is called without F02, and the stored params have F02 in `excludedFarms` with a geometry reason; (b) subset "valid" with an overlapping F03 → F03 is not sent and is excluded with `{ kind: "overlap" }`; (c) direct entry (no validation results), `validatePolygons` resolves with `invalid_geometry` for P02 → it is called with the farms, the country and `"deforestation-analysis"`, `analyzeLayers` is called without P02, and `polygonsValidationResults` stays `null`; (d) direct entry, `validatePolygons` rejects → `analyzeLayers` is not called and the analysis error snackbar shows; (e) every farm has a geometry error → `analyzeLayers` is not called and the `noFarmsToAnalyze` message shows.
- [x] 2.2 Regression guard in the same file: direct entry with two overlapping farms (only `overlap` inconsistencies) sends both and excludes none. Existing tests that call `analyzeLayers` with all farms keep passing (validated farms without inconsistencies).
- [x] 2.3 In `api/polygonValidation.ts`, add an optional `module?: UsageModule` argument passed to `usageHeaders(country, module)`.
- [x] 2.4 In `performAnalysis`, before `analyzeLayers`: `const validation = polygonsValidationResults ?? (await validatePolygons(data, selectedCountry, "deforestation-analysis"));`, return through `settleStale()` if `!isCurrent()`, compute `excludedFarms = analysisExclusions(data, validation, polygonsValidationResults ? polygonsSubset : "all")`, `const toAnalyse = data.filter((farm) => !excludedIds.has(farm.id))`; if empty, show `noFarmsToAnalyze`, stop loading and reset `analysisMode` as the catch does; else `analyzeLayers(toAnalyse, …)` and `setTerritorialAnalysisParams({ polygonsSubset, selectedMaps: maps, excludedFarms })`. Add `polygonsValidationResults` to the callback's dependencies.
- [x] 2.5 Add the validation statuses to the `serializedData` key (design decision 6).
- [x] 2.6 Falsify: `--find '!excludedIds.has(farm.id)' --replace 'true'` turns 2.1(a) red; `--find '?? (await validatePolygons(data, selectedCountry, "deforestation-analysis"))' --replace '?? null'` turns 2.1(c) red.

## 3. Banner

Globs: apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 3.1 Fix tripwire tests first in `TerritorialAnalysisLayersPageContent.test.tsx`: 5 validated farms with CO-0005 crossing itself → with "all" chosen the banner offers "Todos (4)", says it will use 4 polygons and names CO-0005 as left out for its geometry; without validation the banner adds the sentence about geometry errors.
- [x] 3.2 Regression guard: with "valid" the banner still names every not-valid farm, as today (existing tests).
- [x] 3.3 Compute `geometryErrorIds` in the page from `analysisExclusions(farmsData, polygonsValidationResults, "all")`, make the "all" count `farmsData.length - geometryErrorIds.length`, and pass `geometryErrorIds` to `SubsetBanner`, which names them with `subset.leftOutGeometry` when "all" is chosen.
- [x] 3.4 Keys in both locales: `subset.leftOutGeometry_one/_other` ("{{ids}} queda fuera por un error de geometría." / "{{ids}} quedan fuera por errores de geometría."), `subset.unvalidatedGeometry` ("Los que tengan errores de geometría quedarán fuera del análisis."), and `noFarmsToAnalyze` ("Ningún polígono se puede analizar: todos tienen errores de geometría."), with English equivalents.
- [x] 3.5 Falsify: `--find 'farmsData.length - geometryErrorIds.length' --replace 'farmsData.length'` turns the "Todos (4)" test red.

## 4. Results show only analysed farms

Globs: apps/web/src/hooks/useVisibleDataForAnalysisPage.tsx, apps/web/src/hooks/useVisibleDataForAnalysisPage.test.tsx

- [x] 4.1 Fix tripwire test first in `useVisibleDataForAnalysisPage.test.tsx`: with subset "all" and F10 in `excludedFarms`, the visible farms don't include F10; and with subset "valid", a farm validated manually after the analysis but listed in `excludedFarms` stays hidden.
- [x] 4.2 Regression guard: a farm not in `excludedFarms` is visible whatever its current status, and the results still filter by the analysed layers.
- [x] 4.3 Replace the subset/status filter with `farmsData.filter((f) => !excludedIds.has(f.id))`, `excludedIds` from `territorialAnalysisParams.excludedFarms`; update the comment.
- [x] 4.4 Falsify: `--find '!excludedIds.has(f.id)' --replace 'true'` turns 4.1 red.

## 5. Checks

Files: openspec/changes/exclude-invalid-geometries-from-analysis/tasks.md

- [x] 5.1 From `apps/web`: `pnpm exec vitest run src/utils src/hooks src/components/page/territorialAnalysis src/components/page/reportGeneration src/context src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
