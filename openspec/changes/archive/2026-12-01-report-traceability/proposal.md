## Why

The report cannot be cited or tied to the data it used: the cover prints the day the PDF was
generated, not the analysis (`apps/web/src/utils/report/sections.tsx:232-237`); no page names the
analysis; each layer's scope page prints "Fecha de publicación: N/D" for GFW and TMF
(`sections.tsx:819-827`, both `publishDate: null`); the Monbo version and the dataset versions that
EUDR-1 (#210) added to the contract are never printed; and the satellite caption does not say that
Google does not report the image's capture date (Reg. (EU) 2023/1115, art. 9(1)(g), 10(2)(g),
12(5); EUDR-7, undp/monbo#199).

## What Changes

- **Cover:** "Fecha del reporte" (today) is replaced by the analysis run's ID, its date and time
  with the UTC offset, and the Monbo version from `GET /config`.
- **Footer of every page** (cover included): the analysis ID.
- **Scope and limits page of each layer:** the "Fecha de publicación" row is replaced by
  "Versión del dataset" and "Fecha de publicación del dataset", from `datasetVersion` and
  `datasetReleaseDate` of `GET /maps`; a missing value reads "No informada por la fuente".
- **Map pages with the satellite background:** a fixed note naming Google Maps as the source and
  saying its capture date is not available.
- **PDF properties:** title, subject (with the analysis ID), keywords (the ID) and creator (Monbo
  and its version), in every PDF (complete, per farm, large ZIP).
- New texts in their own `traceability` block of `locales/{es,en}/reportGeneration.json`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `category-report`: the cover shows the analysis run and the Monbo version instead of the report
  date; the scope page shows the dataset version and release date instead of the publish date; the
  satellite caption names its source and the unknown capture date.
- `report-generation`: every page's footer and the PDF's properties carry the analysis ID.

## Impact

- Web only: `utils/report/sections.tsx`, `utils/report/styles.ts`, `utils/report.tsx`,
  `utils/dates.ts`, `locales/{es,en}/reportGeneration.json`, and their tests.
- No API or contract change: the fields come from EUDR-1 (`BaseMapData.datasetVersion`,
  `datasetReleaseDate`, `ConfigData.monboVersion`).
- The stage 2 layer modal (`MapsDetailsModal.tsx`) keeps its "Fecha de publicación" row: out of
  scope (follow-up of EUDR-1's decision on `publishDate`).
- Depends on `analysis-run-identity` (the `run` prop of `ReportDocument`).
