## Why

Second change of EUDR-3 (undp/monbo#195). It closes undp/monbo#188: a production date
typed as text in an Excel cell, such as `05/03/2024`, is kept as written
(`apps/web/src/utils/excel.ts:1024-1028` only converts date cells) and later read by
`new Date` month first (`apps/web/src/utils/dates.ts:8-11`), so 5 March becomes 3 May
without any warning. No upload can declare a production range either. The API now
rejects anything but a valid day (change `validate-production-period-api`), so the web
must read every upload source into a day and report a bad date on its row, before the
upload is sent.

## What Changes

- New `src/utils/productionDate.ts` reads a production date into a `yyyy-MM-dd` day:
  an Excel date cell, or a geo file's date field, gives its local calendar day; text
  must be `yyyy-mm-dd` or `dd/mm/yyyy` (day first); anything else is invalid.
- The Excel reader and the geo file reader normalize `productionDate` and the new
  optional `productionDateEnd` with it. Each row or feature reports an invalid date
  (with the value and the expected formats), or an end date before the start date, as
  a row problem.
- New optional column "Fecha producción fin" / "Production end date" in the four upload
  templates, right after "Fecha producción". Without it (older templates and files) a
  farm has a single date. New geo file attribute `productionDateEnd` · `FECHA_FIN`.
- The templates' example row shows the format: `dd/mm/aaaa` and `25/11/2024` (es),
  `dd/mm/yyyy` and `25/11/2024` (en), and the end column says it is only for a range.
- The in-app upload documentation and the geo file help list the end date and the
  formats.

## Capabilities

### New Capabilities

None (adds requirements to `production-period`, created by the previous change).

### Modified Capabilities

- `production-period`: adds how each upload source reads the dates.
- `farm-upload`: the geo file attribute names add `productionDateEnd` · `FECHA_FIN`.

## Impact

Web only: `src/utils/productionDate.ts` (new), `src/utils/excel.ts`, `src/utils/geoFile.ts`,
`src/interfaces/FarmRow.ts`, `src/locales/{es,en}/common.json`,
`src/content/documentation/{es,en}/upload.md`, `public/files/m1-upload-file-template-*.xlsx`
(4), and their tests. `TEMPLATE_COLUMNS` grows a column, so `resultsExport.ts` stops
type-checking until change 4 writes it.
