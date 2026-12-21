## Why

The Excel reader accepts a GeoJSON polygon whose last position differs from its first: `isValidLinearRing` only checks that a ring has 4 or more valid pairs (`apps/web/src/utils/excel.ts:62-76`), and the WKT check only looks at the keyword (`excel.ts:104-110`). The API refuses such a farm (`polygon-validation`, "Every ring of a polygon is closed"), so the user's whole upload fails at `POST /farms/parse` instead of the row being marked. The Colombian test file has one such farm (`OPEN-RING-01`, 4 positions, open).

## What Changes

- In the Excel reader (methods 1 and 3 with coordinates), a polygon or multipolygon whose ring isn't closed, in GeoJSON or WKT, is an error of its row that says the polygon isn't closed and how to fix it, instead of reaching the API. The source can't be uploaded.
- New i18n key `common:parseFileError:openRing` in es and en.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: the Excel reader marks an open polygon ring on its row.

## Non-goals

- Closing rings automatically (the spec forbids it).
- Geo files (methods 2 and 3): their geometry comes from GDAL as WKT; an open ring there reaches the API's `open_ring` refusal, shown by `parse-refusal-messages-web`.

## Impact

- `apps/web/src/utils/excel.ts`, `apps/web/src/locales/{es,en}/common.json`, tests in `apps/web/src/utils/uploadFieldsReader.test.ts` or `excel.test.ts`.
