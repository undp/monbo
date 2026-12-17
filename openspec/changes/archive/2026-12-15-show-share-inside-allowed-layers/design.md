## Context

Every percentage comes from `layerResult` (`utils/layerCategories.ts`) or `formatResultPercentage`
(`utils/numbers.ts:209`), both in terms of the finding. Readers of `findingText`: the PDF row
(`sections.tsx:388-390`), the GeoJSON (`geojson.ts:147-149`), the stage 2 text
(`resultLabels.ts:35`, flagged only), the report's farm list (`ReportFarmList.tsx:52`, flagged only)
and the admin previews (flagged only). Readers of the number: the Excel
(`findingPercentCell`, `layerCategories.ts:116`).

## Goals / Non-Goals

**Goals:** number and label never contradict each other; a file column has one meaning in all its
rows. **Non-Goals:** see proposal.md.

## Decisions

**D1. Show the side the label names.** `LayerResult` gains `shareSide: "finding" | "inside" |
"outside"` and `shareText`. `avoid` → `finding` with today's text. `required` and flagged →
`outside` with today's finding text. `required` and ok → `inside` with the share inside. No data or
not assessable → `finding` with that text; readers already hide the name then. `finding` and
`findingText` stay for the flagged-only readers. *Rejected:* always the share inside, which puts
"82%" beside "Fuera de la frontera" (the user chose this option on 2026-12-15).

**D2. Formatting the share inside.** `formatInsideShare(value, thresholdPercentage, language)` in
`numbers.ts`: 1 (or within the tolerance) reads "100%"; with threshold 0, any other value goes
through `formatBelowFull` ("> 99,9%", "< 0,1%" under the resolution); otherwise
`formatFindingPercentage(value, 100 − threshold, language)`, with `100 − threshold` rounded to 12
significant digits. So with threshold 5, 0.9496 reads "< 95%" and never "95%": the text still agrees
with the label.

**D3. Full coverage.** `NEAR_FULL_TOLERANCE` (1e-10) moves from `numbers.ts` to `layerResults.ts`
(numbers.ts imports from it, not the reverse). `findingRatio` returns 0 for `required` when
`1 − value` is at most that. One place, so class, text, order and exports agree. 1e-10 of a
1,000 ha farm is 10 cm². `avoid` is not
touched: a tiny loss stays a finding. *Rejected:* rounding in the API, which would move the numeric
baseline.

**D4. Exports.** `LayerResultColumns.findingHeader` becomes `shareHeader`, plus
`share(farm): { cell: number | string; text: string }`. For a `required` category the header is
`common:layerResults:insideHeader` ("{{- name}} — % dentro de la capa" / "% inside the layer"),
the cell is `value × 100` at 12 significant digits and the text `formatInsideShare`, whatever the
class. Every other layer keeps "% hallazgo". Upload ignores columns after the template's, so a
re-upload is unaffected.

**D5. Farm list.** The pill and the row's accessible name read "100% dentro" / "18% fuera" for a
`required` layer. `avoid` pills keep the bare percentage.

**D6. PDF.** The name over the number is `farmSheet.finding`, `farmSheet.shareInside` ("Dentro de la
capa") or `farmSheet.shareOutside` ("Fuera de la capa"). `layerResultFinding` is 70 pt wide
(`styles.ts:242`): widen it if the name wraps.

**Data shape / API contract / infra:** N/A, web only.

**Signal tracing** (`shareSide`): Emitter `layerResult`. Consumers the PDF row and the farm list.
State change: none, it only picks the words. External record: the PDF and the map's list.

## Hazards

- `layerResults.ts`: every screen classifies here; the threshold cases at 7% and 42% must stay `ok`
  (spec "A value exactly on the threshold").
- `numbers.ts`: 91dbf365 fixed values under 100% reading "100%"; D2 keeps that rule.
- `layerCategories.ts`, `resultsExport.ts`: #232 fixed an Excel finding written as 0 under a flagged
  label. With the share inside, the mirror is a flagged farm written as 100: at 12 digits only a
  finding under 1e-12 could round to 100, and D3 already makes that `ok`.
- `geojson.ts`: also feeds the per-farm link of the PDF (`sections.tsx`), which must not carry comments.
- `sections.tsx`, `styles.ts`: `reportAcceptance.test.tsx` pins what the ten EUDR farms print; they
  are `avoid` layers, so it must pass without edits.
- `FarmsList.tsx`: rows are a radio group; the accessible name carries the result.
- Locales and Markdown: parity tests and the 1,400-word cap of `methodology-documentation`.

## Risks / Trade-offs

- [The percentage changes side between rows of the PDF and the list] → its side is always named.
- [Someone reads "% hallazgo" of a frontier layer by name in an export] → the header changes with the
  meaning, so it fails visibly instead of reading an inverted number.
