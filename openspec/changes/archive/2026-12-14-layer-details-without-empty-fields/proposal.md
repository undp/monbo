## Why

The design review's PDF4 found the PDF print "N/D" for a layer's empty fields ("Referencias",
"Consideraciones"). It also found a non-temporal layer (Colombia's agricultural frontier) with a
period and a content date of "2026". The stage-2 "Detalles de las capas" modal has the same "N/D"
rows. After `layer-texts-contract` and `layer-label-from-period`, the report and the modal still
read the removed `resolution`, `contentDate` and `publishDate`. They need one rule for what a
layer's details show (user decisions 5 and 8).

## What Changes

- A shared helper `layerDetails(map, t, language)` lists a layer's coverage, source, resolution
  (from `pixelSize`), coverage period, update frequency, dataset version and dataset release date.
  It leaves out every unknown one except the dataset version and release date, which keep "No
  informada por la fuente".
- PDF:
  - the scope page uses the helper and hides empty references and considerations with their titles;
  - the farm sheet prints no period line for a layer without a period;
  - the methodology's layers table prints the resolution from `pixelSize` and "—" for an unknown
    source or period;
  - no layer field prints "N/D" any more.
- Modal: the same rows and the same rule, with the release date formatted in the UI language.
  "Fecha del contenido" and the free-text "Fecha de publicación" go.
- The EUDR acceptance test of the report follows the new labels ("Global Forest Watch (GFW
  2021–2023) 2021–2023"). The meaning of each case is unchanged.
- The two sample reports linked from the start page are regenerated, since their layer pages
  changed.

## Non-goals

- The farm-level "N/D" of the report (area, producer, crop: farm data, not layer fields).
- PDF3 (maps not overlaid), AT4 (general summary), mobile layout.
- `docs/` (the documenter updates `docs/onboarding.md` and `docs/maps.md`).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-generation`: the report shows only what is known about a layer; the period requirement
  covers layers without a period and the composed label.
- `territorial-analysis`: the layer details modal shows only what is known.

## Impact

- Web: new `src/utils/layerDetails.ts`, plus `src/utils/report/sections.tsx`,
  `src/components/page/territorialAnalysis/MapsDetailsModal.tsx` and
  `src/locales/{es,en}/territorialAnalysis.json`. Tests: `layerDetails.test.ts`,
  `MapsDetailsModal.test.tsx`, `report.test.tsx` and `reportAcceptance.test.tsx`.
- Sample PDFs: `public/files/examples/es/ejemplo-reporte.pdf` and
  `public/files/examples/en/example-report.pdf`.
- No API or numeric change. `regressionResults.json` is untouched.
