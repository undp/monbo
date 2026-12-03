## Why

With 30 m pixels (900 m²), a farm smaller than one pixel cannot be assessed conclusively: the
layer cannot say in which part of the pixel the loss is (Reg. (EU) 2023/1115, art. 9(1)(g) asks
for information that is "adequately conclusive and verifiable"). Today the web classifies such a
farm like any other: the API computes a real ratio below one pixel by design
(`openspec/specs/deforestation-analysis/spec.md:30-38`), `classifyResult` reads only the value and
the rule (`apps/web/src/utils/layerResults.ts:60-72`), and a 40 m² farm with ratio 0 reads "Sin
pérdida detectada". That is case F07 of the source document of undp/monbo#192 (adjustment A12).
`MapData` already carries the layer's nominal `pixelSize` (`apps/web/src/api/schema.d.ts:867`), but
no classification reads it. This is unit EUDR-6 (undp/monbo#198), first of three changes.

## What Changes

- The one classification function takes the farm's area and the layer's pixel size. A farm whose
  known area is below `pixelSize²` is **not assessable** on that layer: its class is `unknown`
  (never `ok`, never `flagged`), whatever its ratio. The API's ratio does not change.
- A helper says at which pixel size a farm is not assessable, so every reading can name it:
  "No evaluable a 30 m" / "Not assessable at 30 m".
- The shared reading of a result (`layerResult`, used by the report, the stage 2 texts and the
  exports) returns that label, with no finding, for a not-assessable result.
- The Excel and GeoJSON exports write "No evaluable a N m" in both columns of that layer.
- Every aggregate built on the classification (`classifyFarmInCategory`, the per-category
  summaries, the per-farm results) counts a not-assessable result as `unknown`, so the plot verdict
  of EUDR-5 treats it as missing data.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `result-classification`: a farm smaller than one pixel of a layer is not assessable on it
  (`unknown`, labelled with the pixel size).
- `results-export`: a not-assessable result is exported with its label in both columns.

## Non-goals

- No change to the API, its ratio, `deforestation-analysis` or the numeric baseline.
- No fourth result class: a not-assessable result is a kind of `unknown` (see design decision 1).
- The stage 2 screens and the PDF report are the next two changes
  (`subpixel-not-assessable-stage2`, `subpixel-not-assessable-report`).
- No minimum-area rule on upload or validation: a small farm is still analysed and listed.

## Impact

- Web only: `apps/web/src/utils/layerResults.ts`, `layerCategories.ts`, `farmCategoryResults.ts`,
  `styling.ts`, `resultLabels.ts`, `numbers.ts`, `geojson.ts`, `resultsExport.ts`, the
  `common` locales and their tests.
- The signature of `classifyResult` and of the helpers built on it changes; the stage 2 callers
  are updated by the next change of the batch (intermediate commits need not type-check).
