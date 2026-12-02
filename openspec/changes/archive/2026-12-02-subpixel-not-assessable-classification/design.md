## Context

Every view takes a result's class from one function, `classifyResult(value, rule)`
(`apps/web/src/utils/layerResults.ts:60-72`), as `result-classification` requires ("Every view uses
the classification", `openspec/specs/result-classification/spec.md:46-48`). The class is one of
`ok | flagged | unknown` (`layerResults.ts:24`). A farm's area comes from the API in m² on
`FarmData.polygon.area` (`apps/web/src/api/schema.d.ts:1592-1594` for a point,
`:1636-1638` for a polygon, where it can be `null`); the report divides it by 10 000 to print
hectares (`apps/web/src/utils/report/sections.tsx:374-378`), and a failed area is `null` or the
`-1` sentinel (`apps/web/src/utils/polygons.ts:26-31`). Each layer carries `pixelSize`, its nominal
pixel size in meters (`schema.d.ts:867`; 30 for layers 0–4 and 10 for layer 5 in
`apps/api/app/maps/index.json`).

The API keeps computing real ratios below one pixel (`openspec/specs/deforestation-analysis/spec.md:30-38`):
this change only changes how the web reads them.

## Goals / Non-Goals

**Goals:**

- One rule, in `layerResults.ts`, decides when a farm is not assessable on a layer, and every
  classification goes through it.
- A not-assessable result never reads as `ok` or `flagged`, and the verdict counts it as missing
  data.
- Every text that prints a single layer result can say "No evaluable a N m".

**Non-Goals:**

- The screens and the PDF (next two changes of the batch).
- Any API, contract or numeric change.

## Decisions

### 1. Not assessable is a kind of `unknown`, not a fourth class

`ResultClass` stays `ok | flagged | unknown`. A not-assessable result is `unknown` everywhere a
class is counted, coloured or combined, and a separate helper tells the readers that need the
reason which pixel size it is below.

- Why: the sub-issue asks the verdict to treat it as missing data, and `unknown` already has
  exactly that behaviour everywhere: the verdict (`classifyFarmInCategory`, `layerResults.ts:135-139`),
  the category summaries, the "No data" map group and the counters. A fourth class would add a
  member to every `Record<ResultClass, …>` (styling, the table filter, the map groups, the summary
  meter, the counters) and a UI decision for each, for the same outcome.
- Rejected: a fourth `notAssessable` class (more surface, same verdict); turning the value into
  `null` where results enter the web (loses the reason, and the ratio the API sent).

### 2. The classification takes a required scale

```ts
/** A farm's area against a layer's pixel. */
export interface ResultScale {
  /** The farm's area in m², as the API sends it: null or negative when unknown. */
  farmArea: number | null | undefined;
  /** The layer's nominal pixel size in meters (`MapData.pixelSize`). */
  pixelSize: number;
}

/** `pixelSize` when the farm is smaller than one pixel of the layer; null otherwise. */
export const notAssessableAt = (scale: ResultScale | null): number | null

/** The scale of a farm on a layer. */
export const resultScale = (
  farm: { polygon: { area: number | null } },
  layer: Pick<MapData, "pixelSize">
): ResultScale

export const classifyResult = (
  value: number | null | undefined,
  rule: ClassificationRule | null,
  scale: ResultScale | null
): ResultClass
```

- `notAssessableAt` returns `scale.pixelSize` only when the area is a finite number **greater
  than 0** and strictly below `pixelSize ** 2`, and `pixelSize` is a finite number greater than 0.
  An unknown area (`null`, `undefined`, `-1`, `0`) or pixel size gives `null`: the result is
  classified as before. The sentinel is only compared, never used in arithmetic.
- The body is written so the tripwires' mutants find their strings:

  ```ts
  const area = scale?.farmArea;
  if (scale === null || typeof area !== "number" || !Number.isFinite(area) || !(area > 0))
    return null;
  if (!Number.isFinite(scale.pixelSize) || !(scale.pixelSize > 0)) return null;
  return area < scale.pixelSize ** 2 ? scale.pixelSize : null;
  ```

  900 m² on a 30 m layer is assessable.
- `classifyResult` returns `unknown` for a `null`/missing value or rule (as today), then for a
  not-assessable scale, then applies the threshold. Order matters only for readability: every
  branch returns `unknown`.
- The third parameter is **required** (`ResultScale | null`, not optional) so `tsc` makes every
  caller decide; `null` means "no farm/layer pair" and is used only where the call is about the
  threshold, not about a farm: `formatResultPercentage` (`apps/web/src/utils/numbers.ts:199-214`,
  which only picks how to print a finding) and the admin's category preview (next change).
- Why here and not on the rule: the rule is per category (`categoryRule`,
  `layerResults.ts:75-80`), and several callers build it once per category
  (`farmCategoryResults.ts:42-45`, `layerResults.ts:206-208`); pixel size is per layer, area per farm.
- No import from `polygons.ts` (its `knownArea` would do): `polygons.ts` imports `numbers.ts`,
  which imports `layerResults.ts` (`polygons.ts:3`, `numbers.ts:3-7`), so the import would close a
  cycle. The check is three comparisons, written in place.

### 3. Helpers built on the classification take the farms and layers they need

| Helper (file:line today) | Change |
|---|---|
| `countResults(values, rule)` (`layerResults.ts:98-105`) | Removed. Its only caller (`hooks/useNoObservationsCountByMap.tsx:18`) moves to `groupFarmsByResult` in the next change. |
| `groupFarmsByResult(farms, mapResults, rule)` (`:111-128`) | Farms become `{ id: string; polygon: { area: number \| null } }`; new 4th parameter `layer: Pick<MapData, "pixelSize"> \| null` (null: no scale). |
| `classifyFarmsByCategory` / `summarizeCategories` / `summarizeFarmResults` (`:193-264`) | Farms gain `polygon.area`; layers gain `pixelSize`. Each layer is classified with `resultScale(farm, layer)`. |
| `farmCategoryResults` (`farmCategoryResults.ts:30-64`) | Farms gain `polygon.area`. `FarmLayerResult` gains `scale: ResultScale`, so a reader can call `layerResult` with it. |
| `getResultChipColor` / `getResultChipBackgroundColor` (`styling.ts:28-36`) | Gain the `scale` parameter, passed through. |
| `layerResult(value, category, t, language)` (`layerCategories.ts:37-62`) | New required 5th parameter `scale: ResultScale \| null`. `LayerResult` gains `notAssessableAt: number \| null`. A not-assessable result returns `resultClass: "unknown"`, `finding: null`, and `findingText` = `label` = `t("common:layerResults:notAssessable", { size })`. |
| `layerResultColumns(results, maps, categories, t, language)` (`:104-132`) | Its `result(farmId)` becomes `result(farm)` with `farm: Pick<FarmData, "id" \| "polygon">`, and reads the scale from the farm and the column's map. |
| `layerResultText(value, category, t, language)` (`resultLabels.ts:12-27`) | New `scale` parameter, passed to `layerResult`; a not-assessable result prints its label. |

`layerResult`'s argument order keeps `language` before `scale` to avoid touching the meaning of
existing calls; `language` loses its default only if TypeScript requires it (a required
parameter cannot follow an optional one): the coder makes `language` required and updates the
calls, which all pass it already except tests.

### 4. Texts

New keys in `common.json`, block `layerResults` (already the exports' block, `es` and `en`):

- `notAssessable`: "No evaluable a {{size}} m" / "Not assessable at {{size}} m".

`size` is the pixel size formatted with `formatNumber(size, 0, language)` so "10" and "30" read the
same in both languages.

### 5. Size of the change

About 17 files, above the 15-file guideline: eight of them are the tests that sit next to each
helper, and the helpers change together because they share the new parameter. Splitting them
would leave a change whose only content is a signature its callers don't use yet.

## Data shape / API contract / cross-stack wiring

- Data shape: N/A — no stored data; one web-side field (`notAssessableAt`) on two web types.
- API contract: N/A — the API, `openapi.json` and `schema.d.ts` do not change.
- Cross-stack wiring: N/A — web only.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/layerResults.ts` | A caller that does not pass the farm's area silently classifies a sub-pixel farm as `ok`, so two views disagree. Mitigated by the required parameter. | `openspec/specs/result-classification/spec.md:46-48`; PR #218 moved the verdict here for the same reason (`plotVerdict.ts:8-9`). |
| `apps/web/src/utils/layerResults.ts` | The `-1` area sentinel compared as a real area would make every failed-area farm "not assessable" (−1 < 900). | `CLAUDE.md` invariants; `polygons.ts:26-31`. |
| `apps/web/src/utils/layerCategories.ts` | The report, stage 2 and the exports must read alike; `layerResult` is the shared reading. | `layerCategories.ts:18-20`; `resultLabels.ts:5-11`. |
| `apps/web/src/utils/farmCategoryResults.ts` | No known hazard beyond the shared one above. | — |
| `apps/web/src/utils/styling.ts` | No known hazard. | — |
| `apps/web/src/utils/resultLabels.ts` | Flagged text concatenates finding and label; a not-assessable result must not print a finding. | `resultLabels.ts:24-26`. |
| `apps/web/src/utils/numbers.ts` | Calls `classifyResult` only to choose a threshold format; passing a scale there would hide nothing but couples formatting to the farm. `null` keeps it as is. | `numbers.ts:199-214`. |
| `apps/web/src/utils/geojson.ts`, `resultsExport.ts` | The finding cell is a number in the Excel; a not-assessable one must be text, like "No data". | `layerCategories.ts:91-95`; `openspec/specs/results-export/spec.md:49`. |
| `apps/web/src/locales/{es,en}/common.json` | Parity test fails on a key in one locale only. | `apps/web/src/locales/locales.test.ts`. |

## Signal tracing

The new signal is the "not assessable" reading of a result.

- **Emitter:** `notAssessableAt` / `classifyResult` in `layerResults.ts`, and `layerResult` in
  `layerCategories.ts`.
- **Consumer:** every aggregate (`classifyFarmInCategory`, summaries, `farmCategoryResults`) reads it
  as `unknown`; the exports write its label; the next two changes show it on screen and in the PDF.
- **State change:** the farm's class on that layer becomes `unknown`, so its plot verdict can no
  longer be `ok`.
- **External record:** the Excel/GeoJSON exports in this change; the PDF report in
  `subpixel-not-assessable-report`.

## Risks / Trade-offs

- [The table filter and the map group still say "Sin dato" for a not-assessable farm] → the cell,
  popup and report say "No evaluable a N m"; counting both as missing data is the sub-issue's rule.
- [Geodesic area vs. the raster's pixel] → `pixelSize` is nominal (a 30 m GFW pixel in EPSG:4326 is
  not exactly 900 m²); the rule is a conservative screen, not a measurement, and the docs say so.
