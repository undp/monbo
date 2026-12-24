## Why

The admin needs a place to create, name, publish and delete a country's report types. The user decided that «Informes» replaces «Campos» in the admin: the list of report types leads to each report's field editor (`report-types-admin-web-editor`).

## What Changes

- New page `/[locale]/admin/reports`, «Informes» in the sidebar and the header's admin menu, replacing «Campos».
- One card per report type: name, description, «EUDR» and publication chips, how many fields it asks for, «Editar campos», a pencil for its texts, a publish switch and a trash. The built-in report can't be unpublished or deleted.
- «Nuevo informe» opens a form (names and descriptions, both languages); the new report starts unpublished and its editor opens.
- Coded refusals (`report_name_used`, `reports_cap`) are shown with their own sentences; an unreadable or invalid `reports.json` locks the page.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-types`: the report types administration UI.
- `layer-administration`: the sidebar's «Campos» becomes «Informes».
- `admin-deletion`: report types use the shared delete modal and icon buttons.

## Impact

- Web: `src/components/reusable/Header/adminSections.ts`, `src/app/[locale]/admin/(signed-in)/reports/page.tsx` (new), `src/components/page/admin/AdminReportsPageContent.tsx`, `ReportCard.tsx`, `ReportFormDialog.tsx` (new), `src/locales/{es,en}/{admin,common}.json`, and their tests.
- No API change.
