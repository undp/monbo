## Why

The web reads one configuration per country (`GET /fields` into `DataContext`, spec `upload-fields`, "Web loads the selected country's fields"). With report types it must load the country's reports, keep the one the user chose for the flow, send it with the upload, and remember which report the loaded farms were parsed with, so that results, the PDF and the exports never mix two reports.

## What Changes

- The web loads `GET /reports?country=` instead of `GET /fields`, once per country, with the same rules: cleared on a country change, a late response ignored, no polling, no refetch on a language change, kept across a remount.
- `DataContext` keeps:
  - the chosen report (`selectedReportId`, `null` = the built-in one);
  - the report the loaded farms were parsed with (`farmsReportId`).
- `uploadFields` and `uploadFieldsError` stay, now derived from the chosen report, so every reader, the template, the manual form and the examples work unchanged.
- Choosing another report counts as a change of the upload list (`uploadSourcesRevision`), so stage 2's "Elegir capas" re-parses instead of keeping farms parsed for the other report.
- New hooks: `useUploadReports()` (the list, the chosen report, the setter) and `useFarmsReport()` (the loaded farms' report and its fields), used by the next changes.
- `src/api/uploadFields.ts` and `GET_FIELDS_URL` are removed. `GET_REPORTS_URL` takes their place, with a build-time override `NEXT_PUBLIC_GET_REPORTS_URL`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: the web loads the country's reports, and the fields are the chosen report's.
- `report-types`: the web keeps the chosen report and the loaded farms' report.

## Impact

- Web: `src/context/DataContext.tsx`, `src/api/uploadReports.ts` (new), `src/api/uploadFields.ts` (removed), `src/config/env.ts`, `.env.template`, `src/interfaces/UploadReport.ts` (new), `src/hooks/useUploadReports.ts` and `src/hooks/useFarmsReport.ts` (new), `src/test/renderWithData.tsx`.
- No visible change yet: with one report the UI is the same. The selector, and sending `report` with the upload, come in `report-types-web-upload`.
