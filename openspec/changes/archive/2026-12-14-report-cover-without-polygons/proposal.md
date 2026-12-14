## Why

The PDF report's cover photo shows two light-blue polygons over a field
(`apps/web/public/images/report/cover.jpg`, 1280×640, polygons baked into the image), with a small
caption "Imagen referencial · no corresponde a los polígonos analizados"
(`utils/report/sections.tsx:233-243`, `locales/es/reportGeneration.json:91`). In a due-diligence
document a reader can take those polygons for the result (design review PDF2).

## What Changes

- The cover uses the polygon-free aerial photo of the flow header
  (`public/images/aerial-river-rainforest.jpg`), cropped to 2:1 and recompressed to at most 120 KB,
  as a new file `public/images/report/cover-aerial.jpg`. The old `cover.jpg` is deleted.
- The caption "Imagen referencial · no corresponde a los polígonos analizados" / "Illustrative
  image · not the analysed polygons" is removed, with its key and style.
- The two sample reports linked from the start page are regenerated, since their cover changed.

## Non-goals

- A map of the analysed farms on the cover.
- Any other part of the cover (logos, ID, title, categories, data row) or of the report.
- `docs/` (the documenter updates `docs/onboarding.md`, which describes the cover and its caption).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `category-report`: the cover's image has no polygons and no caption (and the requirement's text
  catches up with where the analysis ID already is).

## Impact

- Web: `src/utils/report/{assets.ts,sections.tsx,styles.ts}`, `locales/{es,en}/reportGeneration.json`,
  `public/images/report/{cover.jpg → cover-aerial.jpg}`, `src/utils/report.test.tsx`, and the sample
  PDFs in `public/files/examples/{es,en}/`.
- No API, contract or numeric change.
