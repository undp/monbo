## Why

In the client meeting (2026-12-07), the stage 2 summary cards ("0 de 6 Libre de deforestación",
"4 con observaciones · 2 sin dato") were found confusing: nothing on screen says the figure combines
every layer of the category, and the step footer repeats the same combined counts right under the
table's per-layer "Total sin observaciones" row, so "1 sin observaciones" (GFW) and "0 sin
observaciones" (footer) read side by side as a contradiction. A mock-up that added a per-layer
breakdown to the cards was judged too dense. The results table, with its sticky total row, is
enough. In the same review, the "Validación lista: N listos, M por revisar" notice from stage 1 was
seen still open over that total row on stage 2, because it is a warning and warnings never close
on their own.

## What Changes

- Remove the per-category summary cards from the stage 2 results page (`/territorial-analysis`).
  The table's "Total sin observaciones" row stays as the page's only summary.
- Remove the counters ("N sin observaciones", "N con observaciones", "N sin dato") from the stage 2
  step footer. It keeps "Cambiar capas" and "Ir al reporte".
- Remove the code and texts only those two used: `summarizeCategories`, `summarizeFarmResults`,
  their i18n keys and the theme's summary meter colors.
- Keep the rule that combines a farm's layer classes into its class in a category, now stated in
  `result-classification` instead of in the removed summary requirement. The PDF report and the
  report page's farm list still use it. Its meaning does not change here.
- Open the stage 1 "Validación lista: N listos, M por revisar" notice as an information notice, so
  it closes after 6 seconds like the other non-error notices. The separate warning about earlier
  manual validations stays a warning.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: drop "Results summarised per category". The results page's step footer
  no longer counts farms.
- `result-classification`: add the rule that combines a farm's layer classes into its class in a
  category, unchanged, and drop "summary per category" from the views that classify.
- `interface-style`: drop the summary meter from the theme's result colors, and drop the territorial
  results from the summary cards' type-scale requirement.
- `validation-results`: the validation notice is an information notice when there are farms to
  review.

## Impact

- Web only (`apps/web`). No API, contract, `openapi.json`, `schema.d.ts`, raster or numeric
  baseline change.
- Files: the results page, `CategorySummaryCards` (deleted with its test), `PageFooter`,
  `utils/layerResults.ts`, `config/theme.ts`, the territorial analysis locales (`es`, `en`), the
  stage 1 upload page, and their tests.
- The PDF report, the Excel and GeoJSON exports and the EUDR acceptance cases are unchanged.
- `docs/onboarding.md` describes the summary cards (§2, the stage 2 step). The `documenter` updates
  it in the same PR.
