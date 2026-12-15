## Why

PR #286 made the percentage of a layer that marks what is allowed (a `required` category, like the
agricultural frontier) match the result: the part inside when the farm complies, the part outside
when it doesn't. Trying it, the product owner found that a number whose meaning changes with the
result is confusing. A farm 58.9% inside reads "41.1% outside" while its neighbour reads "100%
inside", and the Excel already says 58.9. The percentage should have one meaning everywhere: how
much of the farm is inside the layer.

## What Changes

- For a `required` layer, every view shows the share of the farm inside the layer, whatever the
  result: the stage 2 results table, the farm's detail and the farm list on the map, the report
  page's farm list, the PDF's farm sheet and map page, and the admin's category previews. The text
  names it ("82% dentro" / "82% inside"; "Dentro de la capa" in the PDF).
- The methodology page and the PDF's methodology text say so.
- `LayerResult` has one share, so the `outside` side and the duplicated `findingText` go away.

## Non-goals

- Which farms have findings doesn't change: the threshold still applies to the part outside.
- `avoid` layers (deforestation, protected areas) don't change: their finding is already the part
  inside the layer, and keeps its name.
- The Excel and GeoJSON downloads don't change: they already carry the part inside.
- A complying farm still shows only its label in the results table, and a flagged point only its label.
- The result labels are each category's data, edited in `/admin`. "Fuera de la frontera agrícola"
  next to "58,9% dentro" reads as a contradiction, so the owner will change it to "Con área fuera de
  la frontera agrícola" there. No code carries that text.
- The API, its contracts and the calculation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the results table, the farm's detail and the map's farm list.
- `category-report`: the PDF's percentage and its methodology page.
- `report-generation`: the tooltip of the report page's farm list.
- `layer-administration`: the category previews' result chip.
- `methodology-documentation`: what the categories section says about the percentage.

## Impact

Web only (`apps/web/src/`): `utils/layerCategories.ts`, `utils/resultLabels.ts`,
`utils/report/sections.tsx`, four components, the `es` and `en` texts, and their tests.

Manual step, in dev and then in production: in `/admin`, change the "with findings" label of the
Frontera agrícola category to "Con área fuera de la frontera agrícola" / "With area outside the
agricultural frontier".
