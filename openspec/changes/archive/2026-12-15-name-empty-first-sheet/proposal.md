## Why

Monbo reads only an Excel's first sheet. With the farms on the second sheet and the first one blank,
the step said "El archivo está vacío", which is false: the user opens the file, sees the farms and
doesn't know what to fix. Nothing in the app said that only the first sheet is read. Found in the
review of PR #287.

## What Changes

- An Excel whose first sheet is blank, but not another one, says so and asks to put the farms in the
  first sheet.
- "El archivo está vacío" stays for an Excel with no text in any sheet, and for a 0-byte file.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "An Excel that can't be read says why" tells the two cases apart.

## Impact

- `apps/web/src/utils/excel.ts`, `apps/web/src/utils/uploadSources.ts` and `locales/*/common.json`.
- No API, contract or stored data changes.
