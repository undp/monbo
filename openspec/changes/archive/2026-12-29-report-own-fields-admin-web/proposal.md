## Why

After `report-own-fields-api`, each report owns its fields, but the admin's report page still shows every field of the country with a red «No está en este informe» chip, offers «Nuevo campo» only, deletes only custom fields and names "the other reports" that share a field. The user asked for the page to list only the report's fields, to add suggested fields or create new ones from «Agregar campo», and to delete per kind, on every report page, EUDR included.

## What Changes

- The report page lists only the fields in the report (`GET /admin/reports/{id}/fields`'s `fields`). The red chip «No está en este informe» goes away.
- The header's «Nuevo campo» becomes «Agregar campo» / «Add field», a menu with the suggested fields the report lacks (`availableBuiltins`) and «Crear campo nuevo» / «Create a new field». Choosing a suggested field calls the new `POST …/fields/builtin`. The production end date waits for an active production date; «Crear campo nuevo» waits under the per-report cap.
- Each row keeps three switches, «Activo» / «Active» (renamed from «En este informe»), «Obligatorio» and «Sale en el PDF», plus edit, and a trash for every suggested and custom field, except the fixed fields and, in EUDR, the EUDR minimum.
- The delete modal speaks per kind: a custom field is deleted from this report and its key stays reserved; a suggested field is taken out and can be added again. It no longer names other reports.
- Texts that said custom fields are shared (subtitle, legend, cap, delete modal, the reports page's delete modal and `catalogueErrors` warning) say each report has its own fields. Every text in `es` and `en`.
- `api/adminFields.ts` gains `addAdminBuiltinField`; the test factory gains `availableBuiltins`.

## Non-goals

- Any API change (done in `report-own-fields-api`).
- The upload page's report section (`report-type-own-section`).
- Copying a field from one report to another, or reordering the «Agregar campo» menu.
- A redesign of the reports list page beyond the two texts that became false.
- Any `docs/` page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: "Fields administration UI" lists only the report's fields, adds «Agregar campo», renames the include switch to «Activo» and deletes per kind.
- `report-types`: "Report types administration UI" changes the delete modal's sentence about fields and the `catalogueErrors` warning.
- `admin-deletion`: "Delete and edit actions in the admin" lets the modal of a suggested field say it can be added again.

## Impact

- Web: `components/page/admin/AdminFieldsPageContent.tsx`, `FieldRow.tsx`, `fieldRules.ts`, new `AddFieldMenu.tsx`, `api/adminFields.ts`, `test/factories.ts`, `locales/{es,en}/admin.json`, and their tests.
- Restores the web type-check broken by the contract change of `report-own-fields-api`.
