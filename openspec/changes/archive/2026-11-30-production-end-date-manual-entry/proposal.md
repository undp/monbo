## Why

Third change of EUDR-3 (undp/monbo#195). A farm drawn on the map can only declare one
production date (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx:96`).
It is sent as the UTC instant of local midnight (`ManualFarmModalForm.ts:111-114`). The API
now takes `yyyy-mm-dd` days and an optional end date
(`validate-production-period-api`), and the uploads send days
(`read-production-date-uploads`). The form must do the same, and also let the user
declare a range.

## What Changes

- The manual farm form gets an optional "Production date (end)" date input under the
  start date. The start date's label becomes "Production date (start)".
- Both dates are sent as the `yyyy-MM-dd` value the date input gives, with no conversion
  to an instant.
- An end date before the start marks the end field ("must not be before the start
  date") and does not add the farm.
- Edit mode loads a saved row's days with `readProductionDay`, so a `yyyy-MM-dd` day
  doesn't shift west of UTC.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: the optional fields add the production end date. The dates are
  sent as days and an end before the start is rejected.

## Impact

`src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`, `ManualFarmFields.tsx`,
`src/locales/{es,en}/manualFarm.json` and their tests. There is no API change.
