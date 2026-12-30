## Why

After `report-types-web-data` the web keeps a chosen report, but nothing lets the user choose one, and the upload doesn't tell the API which report to validate against. The farms would be validated as EUDR while the step showed another report's template.

## What Changes

- A «Tipo de informe» select in the upload step of both stages, above the methods, shown only when the selected country has more than one report. The chosen report's description is its helper text.
- Choosing a report re-reads the listed files and re-checks drawn farms (through the chosen report's fields, from changes 5 and 6), without clearing the list.
- `generateFarmsData` takes the report id and sends it as `report` to `POST /farms/parse`, next to `locale`.
- Both upload pages send the chosen report's id, captured when the request starts, and record it as the loaded farms' report when the farms arrive.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: the upload step offers the country's report types.
- `report-types`: uploads send the chosen report and record it with the farms.

## Impact

- Web: `src/api/farms.ts`, both upload page contents, `src/components/page/uploadData/ReportTypeSelect.tsx` (new), `FarmsUploadStep.tsx`, `src/locales/{es,en}/common.json`, and their tests.
- API: none (the `report` parameter exists since `report-types-api-parse`).
