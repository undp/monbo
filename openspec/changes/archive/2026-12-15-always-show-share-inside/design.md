## Context

`layerResult` (`apps/web/src/utils/layerCategories.ts`) reads a result for every view. It returns
`findingText` (the finding, `1 − value` for `required`) and `shareSide` + `shareText`, which switch
between the part inside and the part outside with the class. The stage 2 text
(`utils/resultLabels.ts`), the report page's tooltip (`ReportFarmList.tsx`) and the admin previews
(`CategoryPreview.tsx`, `PixelGridPreview.tsx`) use `findingText`; the map's list (`FarmsList.tsx`)
and the PDF (`utils/report/sections.tsx`) use the share. So the same farm already reads
differently between views.

## Goals / Non-Goals

**Goals:** one meaning for the percentage of a `required` layer, in one place.

**Non-Goals:** the classification, the exports, the result labels, `avoid` layers.

## Decisions

**D1. `LayerResult` carries one share.** `shareSide` is `"finding" | "inside"`, decided by the
polarity and never by the class. `shareText` is the bare percentage ("82%"), for the PDF, which
prints the name in its own line. `shareLabel` is the percentage with its name ("82% dentro"), or
equal to `shareText` for a finding and for the no-data texts. `findingText` is removed: for `avoid`
and no data it equals `shareText`, and for `required` nothing shows it any more. `finding` stays: the
lists sort by it.
*Rejected:* a formatter per view, which is how the views drifted apart.

**D2. The text is `formatInsideShare`, unchanged.** It already handles both sides of the threshold
for the exports: "< 95%" when the farm falls just short of 95%, "> 99,9%" when it isn't entirely
inside. So a flagged farm never reads "100%" nor the least the category asks for.

**D3. "dentro" / "inside" is `common:layerResults:insideShare`**, in the language given to
`layerResult` (`lng`), since the category preview prints the chip in both languages at once. Both
locales are preloaded (`utils/i18n.ts`). `territorialAnalysis:farmShare` goes away.

**D4. The stage 2 text.** A flagged polygon on a `required` layer reads "<share> dentro · <label>".
"82% del área dentro" is longer than the cell needs and says the same. `avoid` keeps "<finding> del
área · <label>".

## Failure modes

- A flagged farm reading "100% dentro": covered by `formatInsideShare` and a test with threshold 0.
- The number disagreeing with the colour: the class still comes from `classifyResult`; the tests
  assert the class and the text together.

## Hazards

- `utils/layerCategories.ts`: exports and views share it; changing `share()` would move the Excel
  numbers. Evidence: `layerCategories.test.ts`, "is the part inside for a required category".
- `utils/report/sections.tsx`: "Dentro de la capa" must fit on one line on the map page; a test lays it
  out (`report.test.tsx`, "prints its name on one line on the map page").
- `content/documentation/*`: the page has a word cap and an es/en parity test
  (`MethodologyDocument.test.tsx`).
- The other files have no known hazard.

## API contract / data / signals

N/A: web presentation only. No signal between stages.
