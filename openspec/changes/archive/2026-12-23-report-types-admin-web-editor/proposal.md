## Why

`report-types-api-admin-fields` moved the field admin routes to `/admin/reports/{report}/fields/*` without an alias, so the admin's «Campos» page stops working until the web follows. Each report type now has its own fields, flags and order, so the page becomes a per-report editor. The EUDR minimum must be visible as locked switches rather than as a 400 after the click.

## What Changes

- The fields page becomes the report editor at `/[locale]/admin/reports/{id}`, titled with the report's name, with a way back to «Informes».
- `api/adminFields.ts` takes the report id in every call; a new `api/adminReports.ts` wraps `/admin/reports` (the list is used here; the rest by `report-types-admin-web-reports`).
- The switches read «En este informe», «Obligatorio» and «Sale en el PDF». A field out of the report shows «No está en este informe».
- In the built-in report, `productionDate`, `production` and `cropType` have their three switches on and locked, with «El informe EUDR siempre pide este dato.».
- A new field is created in the catalogue and included in this report only.
- Deleting a custom field names the other reports it is removed from.
- `/[locale]/admin/fields` is removed. **BREAKING (admin web only):** old bookmarks get a 404. The sidebar's «Campos» entry is replaced in `report-types-admin-web-reports`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: the fields administration UI is a per-report editor.

## Impact

- Web: `src/api/adminFields.ts`, `src/api/adminReports.ts` (new), `src/interfaces/UploadReport.ts`, `src/components/page/admin/AdminFieldsPageContent.tsx`, `FieldFormDialog.tsx`, `fieldRules.ts`, `src/app/[locale]/admin/(signed-in)/reports/[id]/page.tsx` (new), `src/app/[locale]/admin/(signed-in)/fields/page.tsx` (removed), `src/locales/{es,en}/admin.json`, and their tests.
- No API change.
