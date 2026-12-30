## Why

After `report-types-web-upload`, the farms are parsed with the chosen report and the report is recorded with them. The results pages still read `useUploadFields()`, which follows the report chosen now. A user who chose another report after the analysis would get exports and farm details with fields the farms were never validated against.

## What Changes

- The farm details, the Excel and GeoJSON exports of both stages, and the report page's GeoJSON download read the loaded farms' report's fields through `useFarmsReport()` (change 5) instead of `useUploadFields()`.
- A test factory `makeReport` builds an `UploadReport` for tests.
- The PDF follows in `report-types-pdf`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-types`: results use the loaded farms' report.

## Impact

- Web: `src/components/page/territorialAnalysis/FarmDetails.tsx`, `src/components/page/polygonsValidation/DownloadPageData.tsx`, `src/components/page/territorialAnalysis/DownloadPageData.tsx`, `src/components/page/reportGeneration/DownloadFormatModal.tsx`, `src/test/factories.ts`, and their tests.
