Run the web tests from `apps/web` (`pnpm exec vitest run <path>`). After this change, `pnpm exec
tsc --noEmit` must only fail in `src/utils/report/` (next change).

## 1. The layer reading carries the layer

Files: apps/web/src/hooks/useLayerRules.ts, apps/web/src/hooks/useLayerRules.test.tsx, apps/web/src/hooks/useNoObservationsCountByMap.tsx, apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.test.tsx

Disjoint from groups 2 and 3; both import it.

- [x] 1.1 `LayerReading` gains `layer: MapData | null`; `NO_READING` gets `layer: null`; each reading carries its `selectedMaps` entry.
- [x] 1.2 `useNoObservationsCountByMap`: count with `groupFarmsByResult(farmsData, mapResults, rule, layer)` (design decision 2); `count` is `null` when every farm is `unknown`, else the `ok` group's length.
- [x] 1.3 Tests: `useLayerRules.test.tsx` — a reading returns its layer, and `NO_READING` has `layer: null` (regression guard; mutant `--find "layer: null" --replace "layer: undefined"` on `apps/web/src/hooks/useLayerRules.ts` must turn the `toBeNull` assertion red). `NoObservationsCounterChip.test.tsx` (fix tripwire) — with a 40 m² farm at `0` and a 10 000 m² farm at `0` on a 30 m layer, the counter shows 1. Mutant: `--find "rule, layer)" --replace "rule, null)"` on `apps/web/src/hooks/useNoObservationsCountByMap.tsx`.

## 2. Results table, farm list, map and popup

Files: apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx, apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx

- [x] 2.1 `LayerResultsTable`: cell, filter and sort with the farm's scale (design decision 2).
- [x] 2.2 `FarmsList`: class and text with the scale; sort value `null` when not assessable.
- [x] 2.3 `MapView`: pass the layer to `groupFarmsByResult`.
- [x] 2.4 `FarmDetails`: pass the scale to `layerResultText` and `getResultChipColor`.
- [x] 2.5 Tests (fix tripwires), each with a 40 m² farm at `0` on a 30 m layer and a regular farm:
  - `LayerResultsTable.test.tsx`: the cell reads "No evaluable a 30 m"; filtering by "Sin dato" lists it. A 400 m² farm on a 10 m layer reads the category's `ok` label (regression guard). Mutant: `--find "layerResultText(value, category, t, i18n.language, scale)" --replace "layerResultText(value, category, t, i18n.language, null)"` on `LayerResultsTable.tsx` (the coder writes the call with that text).
  - `MapView.test.tsx`: the farm is in the "No data" group. Mutant: `--find "rule, layer)" --replace "rule, null)"` on `MapView.tsx`.
  - `FarmDetails.test.tsx`: the popup reads "No evaluable a 30 m". Mutant: `--find "i18n.language, scale)" --replace "i18n.language, null)"` on `FarmDetails.tsx`.
  - `FarmsList` has no test file: cover it in `MapView.test.tsx` (the list renders inside the map view) by asserting the row's text is the not-assessable label; if it does not render there, add `FarmsList.test.tsx` with the shared test helpers.

## 3. Report farm list and admin preview

Files: apps/web/src/components/page/reportGeneration/ReportFarmList.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx, apps/web/src/components/page/admin/CategoryPreview.tsx, apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx, apps/web/src/components/page/territorialAnalysis/PageFooter.tsx

- [x] 3.1 `ReportFarmList`: tooltip rows read the not-assessable label (design decision 2).
- [x] 3.2 `CategoryPreview`: pass `null` as the scale. `CategorySummaryCards`, `PageFooter`: only the type changes `tsc` asks for, if any.
- [x] 3.3 Test (fix tripwire), `ReportPageContent.test.tsx`: a 40 m² farm's category icon is the "no data" one, and its tooltip names "No evaluable a 30 m". Mutant: `--find "i18n.language, scale)" --replace "i18n.language, null)"` on `ReportFarmList.tsx`.
- [x] 3.4 Run `pnpm exec tsc --noEmit` (only `src/utils/report/` may fail) and every test file of this change; green.
