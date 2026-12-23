## Why

Each report type must define its own fields, flags and column order, while field definitions stay shared across the country's reports (a country-level catalogue). Today the field admin (`/admin/fields/*`, spec `upload-fields`) edits one configuration per country. It must edit one report's configuration at a time, and it must keep the EUDR report's minimum from being relaxed.

## What Changes

- **BREAKING (admin API only):** `/admin/fields/*` moves to `/admin/reports/{report}/fields/*`, with the same routes, bodies and refusals: list, create, edit, enable or disable, reorder and delete. No alias: the admin web, its only client, ships in the same release (`report-types-admin-web-editor`).
- For `eudr` the routes write `fields.json` exactly as today.
- For another report:
  - flags, membership (`enabled`) and order go to its `reports.json` entry;
  - labels, examples and custom-field creation and deletion go to the catalogue (`fields.json`).
- Creating a custom field from a report adds it to the catalogue (out of every other report, so disabled in `fields.json` unless the report is EUDR) and enables it in that report.
- Deleting a custom field tombstones it in the catalogue and removes it from every report (cascade). Key reservation (`admin-deletion`) is unchanged.
- **The EUDR minimum:** in `eudr`, `productionDate`, `production` and `cropType` can't be disabled, made optional or left out of the report (400).
- The production end date rules apply per report.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: the field admin routes are per report; the EUDR minimum; the end date rules per report.
- `report-types`: how a report's field writes touch `fields.json` and `reports.json`.

## Impact

- API: `app/modules/admin/fields.py`, `app/modules/admin/__init__.py`, `app/modules/layers/reports.py`.
- Contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (paths change).
- Tests: `tests/modules/admin/test_fields.py` (paths and the relaxed-production cases move to a non-EUDR report), new `tests/modules/admin/test_report_fields.py`.
- The admin web's Fields page breaks against this API until `report-types-admin-web-editor`, in the same batch.
