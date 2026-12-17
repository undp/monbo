## Why

The EUDR due-diligence statement carries each plot's production date or date range
(Reg. 2023/1115, art. 9(1)(d)), and the report must compare it with each layer's coverage
(EUDR-4, undp/monbo#196). Today `productionDate` is free text in every farm model
(`apps/api/app/models/farms.py:63,78,97`) and `validate_production_date` accepts anything
(`apps/api/app/modules/farms/validations.py:130-136`), so the API can neither reject a
date that doesn't exist nor hand the web a period it can compare. Unit EUDR-3
(undp/monbo#195), which also closes undp/monbo#188.

## What Changes

- `/farms/parse` reads a production date and an optional production end date per farm.
  Each one SHALL be a real calendar day written `yyyy-mm-dd` or `dd/mm/yyyy` (day first,
  whatever the locale). An unreadable date, or an end before the start, is a 400 that
  names the farm, never a 500.
- **BREAKING (contract):** `FarmData.productionDate: str` is replaced by
  `FarmData.productionPeriod: {start: date, end: date}`; a single date has
  `start == end`. `InputFarmData` gains `productionDateEnd: str | null`.
- `openapi.json` and `src/api/schema.d.ts` are regenerated (`pnpm contracts`).

## Capabilities

### New Capabilities

- `production-period`: how a farm's production date or date range is written, read and
  validated, shared by every upload path, the API, the report and the exports.

### Modified Capabilities

None in this change (the web's reading, display and exports change in the following
changes of this batch).

## Impact

- API: `app/models/farms.py`, `app/modules/farms/validations.py`, `app/utils/farms.py`,
  `openapi.json`; tests under `apps/api/tests/modules/farms/`.
- Web: `src/api/schema.d.ts` (generated). The web stops type-checking until the next
  changes of this batch read `productionPeriod`; only the batch's final tree must be green.
- No usage-event change: events never carry farm data.
