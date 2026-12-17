## Why

The design review (AT3, PDF4) found one layer named with two periods: the results table's column
says "GFW 2020-2023" (the stored alias), while the map legend and the layer picker say "2021–2023"
(the coverage dates). AT5 found TMF's source cut in the picker with no way to read it whole.
After `layer-texts-contract` the alias is the acronym and the free-text resolution and content
date are gone, so the web has to build the label, the period and the resolution from one source
each: the alias, `periodStart`/`periodEnd` and `pixelSize`.

## What Changes

- `layerLabel` composes the short name "<alias> <startYear>–<endYear>" ("GFW 2021–2023"; "GFW 2023"
  in one year; the alias alone when a date is missing). Every view that names a layer goes through
  it: results table, map selector, farm detail, report farm list, Excel/GeoJSON headers,
  methodology table, modal and PDF.
- `coveragePeriod` no longer falls back to `contentDate`: a layer without years and without dates
  has no period ("—" in the methodology table, nothing in the picker).
- `resolutionText(pixelSize, language)` builds "30 × 30 m" with the language's decimal separator.
  It replaces `shortResolution` in the picker and the methodology table.
- In the layer picker, a source cut at two lines shows its full text in a tooltip, only when it is
  actually cut (new hook `useIsClamped`).
- `layerTexts` (the texts kept per language) drops `resolution`, `contentDate` and `publishDate`.
  The test factories drop them too.

## Non-goals

- The "Detalles de las capas" modal and the PDF's layer fields (`layer-details-without-empty-fields`).
- The admin (`admin-layer-form-single-period`).
- Mobile and tablet layout fixes, AT4 and PDF3.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `territorial-analysis`:
  - new requirement "A layer's short name carries its coverage years";
  - the picker's resolution from the pixel size and its tooltip on a cut source;
  - no content-date fallback in the coverage period;
  - the list of layer texts.
- `methodology-documentation`: the layers table shows the short name, no content date, and the
  resolution from the pixel size.

## Impact

- Web: `src/utils/{layerLabel,layerCatalog,layerTexts,layerCategories}.ts`,
  `src/hooks/{useSelectedMapName.tsx,useIsClamped.ts}`,
  `src/components/page/territorialAnalysis/{MapView,LayerCategoryPicker}.tsx`,
  `src/components/page/documentation/LayerTable.tsx`, `src/test/factories.ts`, and their tests.
- Excel/GeoJSON headers change text ("Deforestación · GFW 2021–2023 — % hallazgo"), as decided.
- No API, analysis or numeric change.
