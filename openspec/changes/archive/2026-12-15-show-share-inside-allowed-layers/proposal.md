## Why

For a category that marks what is allowed (`required`), Monbo always shows the *finding*: the part
of the farm outside the layer (`findingRatio`, `apps/web/src/utils/layerResults.ts:27-28`). A farm
fully inside the agricultural frontier therefore reads "Hallazgo 0%" beside "Dentro de la frontera
agrícola", which looks like 0% inside. The reader expects "100%" there.

There is a second defect behind the same number. A farm fully covered by the layer comes back from
the API up to ~5e-12 below 1, from adding its pixels' slivers (`numbers.ts:118-121` documents it).
The classification only tolerates a few ULPs (`layerResults.ts:37`), so in a category with
threshold 0 such a farm is **flagged as outside**. Measured with `get_loss_area_fraction` on 500
random farms fully inside an EPSG:4326 layer: 248 would be flagged.

## What Changes

- For a `required` layer, the percentage shown **matches the result's label**: the part inside when
  the farm complies ("Dentro de la capa 100%"), the part outside when it doesn't ("Fuera de la capa
  18%"). In the report's farm sheet and map page, and in the map's farm list ("100% dentro", "18% fuera").
- In the Excel and the GeoJSON, a `required` layer's column becomes "% dentro de la capa" / "% inside
  the layer" and always holds the part inside, so it can be sorted and filtered.
  **BREAKING** for whoever reads that column by name.
- A farm within 1e-10 of full coverage counts as fully covered in a `required` category: no finding.
- The methodology page and the report's methodology say which part is shown.
- `avoid` layers don't change anywhere.

## Non-goals

- The API's `value`, the thresholds and the `flagged`/`ok` rule, beyond the 1e-10 tolerance.
- The results table and the farm's detail: they already show the part outside with the flagged label,
  and only the ok label when the farm complies.
- The order of the farm list: largest finding first.
- The color of the layers: `paint-allowed-layers-green`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `result-classification`: a farm fully covered but for rounding has no finding under `required`.
- `category-report`: the percentage and its name match the label; the methodology says so.
- `results-export`: the column of a `required` layer is the share inside.
- `territorial-analysis`: the map's farm list says which side its percentage is.
- `methodology-documentation`: the categories section says which part is shown.

## Impact

Web only: `utils/{layerResults,numbers,layerCategories,resultsExport,geojson}.ts`,
`utils/report/{sections.tsx,styles.ts}`, `FarmsList.tsx`, locales (`common`, `reportGeneration`,
`territorialAnalysis`) and the Markdown of the methodology (`categories.md`, `calculation.md`).
