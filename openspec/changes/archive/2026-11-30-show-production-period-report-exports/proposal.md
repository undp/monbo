## Why

Last change of EUDR-3 (undp/monbo#195). `/farms/parse` now returns
`productionPeriod: {start, end}` instead of `productionDate`
(`validate-production-period-api`). The farm sheet
(`apps/web/src/utils/report/sections.tsx:391-398`), the Excel export
(`apps/web/src/utils/resultsExport.ts:63`) and the GeoJSON export
(`apps/web/src/utils/download.ts:41`) still read `productionDate`. They must show and
write the date or the range, and an export must stay uploadable again.

## What Changes

- The farm sheet prints the single day, or "<start> a <end>" / "<start> to <end>".
- The Excel export writes the start in "Fecha producción" and the end in the new
  "Fecha producción fin" column (empty for a single date).
- The GeoJSON export writes `productionDate` and, only for a range, `productionDateEnd`.
- `calendarDay` (`apps/web/src/utils/dates.ts:24-28`) loses its last callers and is
  removed. The specs' "unreadable date printed as written" case disappears: every farm
  now has valid days.
- Test data (`src/test/factories.ts` `makeFarm`) uses `productionPeriod`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: the farm sheet shows the production period.
- `results-export`: the exports write the start and the end, and an export with a range
  uploads again.

## Impact

`src/utils/report/sections.tsx`, `src/utils/resultsExport.ts`, `src/utils/download.ts`,
`src/utils/dates.ts`, `src/locales/{es,en}/reportGeneration.json`, `src/test/factories.ts`,
and the tests that build `FarmData` with `productionDate`. After this change the web
type-checks again.
