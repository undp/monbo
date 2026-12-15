## Why

The manual test of the integration PR #226 found two defects in the production end-date
column that EUDR-3 (#195, PR #211) added to the four upload templates: the Spanish
header reads "Fecha producción fin" where the team wants "Fecha fin producción", and
its data cells (D4:D940) have no borders, while every other column has them. The column
has only lived on `feat/eudr-report`: it never reached `dev` or production, so the old
header has no users to keep supporting.

## What Changes

- The Spanish header of the end-date column becomes **"Fecha fin producción"** in the
  four upload templates. The English header stays "Production end date".
- The column's data cells get the same style as the production date column next to
  it (text format, font and thin borders), in the four templates.
- The upload reader recognizes "fecha fin producción" and no longer the old name
  (it never shipped). Same for the regression pipeline's header list.
- `regression_farms.xlsx` takes the new header, since it must repeat the Spanish
  template's headers.
- The geo file help panel and the CHANGELOG name the column with its new header.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `production-period`: the templates' end-date column is named "Fecha fin producción" /
  "Production end date" and is styled like the production date column.
- `results-export`: the Excel export's end column carries the new Spanish header.

## Impact

- Files: the four templates under `apps/web/public/files/`,
  `apps/api/tests/regression/regression_farms.xlsx`, `apps/web/src/utils/excel.ts`,
  `apps/api/tests/regression/pipeline.py`, `apps/web/src/locales/es/common.json`,
  `CHANGELOG.md`, and tests in `apps/web/src/utils/excelTemplates.test.ts` and
  `apps/api/tests/regression/test_regression.py`.
- No API contract change: the JSON field stays `productionDateEnd`, so `openapi.json`
  and `schema.d.ts` don't change.
- No numeric change: no regression farm has an end date, so the regression and
  acceptance results don't change.
