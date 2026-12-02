Run the web tests from `apps/web` (`pnpm install --frozen-lockfile` first if `node_modules` is
missing; `pnpm exec vitest run <path>`). The stage 2 components and the PDF still call the old
signatures until the next two changes land: `tsc` is expected to fail on them at this commit.

## 1. Not assessable, in the classification module

Files: apps/web/src/utils/layerResults.ts, apps/web/src/utils/layerResults.test.ts

Groups 1–4 are disjoint; groups 2–4 import group 1.

- [x] 1.1 Add `ResultScale`, `notAssessableAt(scale)` and `resultScale(farm, layer)` as in design decision 2, with the body written exactly as shown there, and a short comment on why the check is in place (the import cycle through `polygons.ts`).
- [x] 1.2 Give `classifyResult` the required third parameter `scale: ResultScale | null`: `unknown` when `notAssessableAt(scale) !== null`, after the `null` value/rule check. Update its doc comment.
- [x] 1.3 Remove `countResults`. Change `groupFarmsByResult` (farms with `polygon.area`, new `layer: Pick<MapData, "pixelSize"> | null` parameter, classifying with `layer ? resultScale(farm, layer) : null`), and `classifyFarmsByCategory`, `summarizeCategories`, `summarizeFarmResults` (farms with `polygon.area`, layers with `pixelSize`). In `classifyFarmsByCategory` write the call exactly as `classifyResult(valuesByLayer.get(layer.id)?.get(farm.id), rule, resultScale(farm, layer))`.
- [x] 1.4 Update the existing calls in `layerResults.test.ts` to the new signatures (scale `null` where the test is about the threshold).
- [x] 1.5 Tests (fix tripwires: red before 1.1–1.2, since `classifyResult` ignores the extra argument), `layerResults.test.ts`, `avoid` rule with threshold 0:
  - 40 m², pixel 30, values `0` and `1` → `unknown`; `notAssessableAt` → `30`;
  - 400 m²: pixel 30 → `unknown`; pixel 10 → `ok`;
  - `summarizeCategories` / `summarizeFarmResults`: a 40 m² farm with `0` on two 30 m layers counts as `unknown`; a 400 m² farm with `0` on a 30 m layer and `0.2` on a 10 m layer counts as `flagged`;
  - `groupFarmsByResult`: the 40 m² farm lands in `unknown`.
  Minimal mutants (each turns at least one test red):
  - `--find "area < scale.pixelSize ** 2" --replace "area < 0"` on `apps/web/src/utils/layerResults.ts`;
  - `--find "classifyResult(valuesByLayer.get(layer.id)?.get(farm.id), rule, resultScale(farm, layer))" --replace "classifyResult(valuesByLayer.get(layer.id)?.get(farm.id), rule, null)"` on `apps/web/src/utils/layerResults.ts`.
- [x] 1.6 Tests (regression guards: green before and after), same file:
  - 900 m², pixel 30, value `0` → `ok`; mutant `--find "area < scale.pixelSize ** 2" --replace "area <= scale.pixelSize ** 2"`;
  - area `null`, `-1` and `0`, pixel 30, value `0` → `ok`; mutant `--find "!(area > 0)" --replace "false"`;
  - scale `null` → classified from the value as before (existing cases keep passing).

## 2. Per-farm results and chip colours

Files: apps/web/src/utils/farmCategoryResults.ts, apps/web/src/utils/farmCategoryResults.test.ts, apps/web/src/utils/styling.ts, apps/web/src/utils/styling.test.ts

- [x] 2.1 `farmCategoryResults`: farms typed `{ id: string; polygon: { area: number | null } }`; classify each layer with `resultScale(farm, layer)`; add `scale: ResultScale` (the one it classified with) to `FarmLayerResult`.
- [x] 2.2 `getResultChipColor` / `getResultChipBackgroundColor`: add the `scale: ResultScale | null` parameter and pass it to `classifyResult`.
- [x] 2.3 Tests (fix tripwires): `farmCategoryResults.test.ts` — a 40 m² farm on a 30 m layer with value `0` has `resultClass: "unknown"` and a `scale` for which `notAssessableAt` is `30`, and its category is `unknown`; `styling.test.ts` — the same scale gives the `unknown` colours. Mutant: `--find "resultScale(farm, layer)" --replace "null"` on `apps/web/src/utils/farmCategoryResults.ts`.

## 3. The shared reading and its texts

Files: apps/web/src/utils/layerCategories.ts, apps/web/src/utils/layerCategories.test.ts, apps/web/src/utils/resultLabels.ts, apps/web/src/utils/resultLabels.test.ts, apps/web/src/utils/numbers.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Add `common:layerResults:notAssessable` to both locales: "No evaluable a {{size}} m" / "Not assessable at {{size}} m".
- [x] 3.2 `layerResult`: required `language` and new required `scale: ResultScale | null`; `notAssessableAt` on `LayerResult` (null in every other branch). A not-assessable result returns `resultClass: "unknown"`, `finding: null`, and `findingText` = `label` = the new text with `size: formatNumber(size, 0, language)`. Update its doc comment.
- [x] 3.3 `layerResultColumns`: `result(farm)` with `farm: Pick<FarmData, "id" | "polygon">`, reading `resultScale(farm, map)`.
- [x] 3.4 `layerResultText`: add the `scale` parameter and pass it through; a not-assessable result prints its label only.
- [x] 3.5 `formatResultPercentage`: pass `null` as the scale (design decision 2).
- [x] 3.6 Tests (fix tripwires): `layerCategories.test.ts` — a 40 m² scale on a 30 m layer reads `{ resultClass: "unknown", finding: null, findingText: "No evaluable a 30 m", label: "No evaluable a 30 m", notAssessableAt: 30 }` in `es` and "Not assessable at 30 m" in `en`, also for value `1`; `layerResultColumns` returns it for that farm. `resultLabels.test.ts` — the text is "No evaluable a 30 m", without a finding. Mutant: `--find "notAssessableAt(scale)" --replace "null"` on `apps/web/src/utils/layerCategories.ts` (the coder calls it exactly once there).
- [x] 3.7 Update the existing tests of the three files to the new signatures.

## 4. Exports

Files: apps/web/src/utils/geojson.ts, apps/web/src/utils/geojson.test.ts, apps/web/src/utils/resultsExport.ts, apps/web/src/utils/resultsExport.test.ts

- [x] 4.1 `generateGeoJsonFarmsDataWithLayerAnalysis` and `buildLayerSheets`: call `result(farm)` instead of `result(farm.id)`. `findingPercentCell` already writes `findingText` when `finding` is `null`: no change there.
- [x] 4.2 Tests (fix tripwires): `resultsExport.test.ts` — a 40 m² farm on a 30 m layer exports "No evaluable a 30 m" in both cells in Spanish; `geojson.test.ts` — "Not assessable at 30 m" in both properties in English. Mutant: `--find "result(farm)" --replace "result({ ...farm, polygon: { ...farm.polygon, area: null } })"` on `apps/web/src/utils/resultsExport.ts`.
- [x] 4.3 Run every test file of groups 1–4 and `src/locales/locales.test.ts`; all green.
