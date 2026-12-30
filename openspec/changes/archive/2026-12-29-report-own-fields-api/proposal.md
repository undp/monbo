## Why

A new report type shows every field of the country on its admin page: the six suggested fields (production date, end date, production, region, crop type, cooperative) appear with a red «No está en este informe» chip and can't be removed, and custom fields are shared by every report through `fields.json`. The user asked for each report to own its fields: only the five fixed fields (ID, producer, coordinates, area, documents) are always there, the rest are added to a report, can be removed from it, and are never shared with another report. This change gives the API that model; the admin page and the upload selector follow in `report-own-fields-admin-web` and `report-type-own-section`.

## What Changes

- **BREAKING (stored data):** a report other than EUDR stores its own fields in its `reports.json` entry: a custom field's full definition (type, labels, example, flags), the `region` and `association` labels, and the tombstones of the custom fields it deleted. It no longer refers to `fields.json`. A stored report written in the old shape (an item that names a `fields.json` custom field by id only) is rejected whole on read. `reports.json` only exists in the demo data of draft PR #318, so there is no migration.
- `fields.json` stays the EUDR report and keeps its shape. A builtin field can be taken out of it with the new strict flag `"removed": true`, always written together with `"enabled": false`, so a release that ignores the flag reads the field as disabled. The EUDR minimum (`productionDate`, `production`, `cropType`) can't be removed.
- A report's public fields (`GET /reports`, `GET /fields`, `POST /farms/parse`) keep their shape: every core and builtin field once (a builtin out of the report is listed disabled, so the web's readers find every builtin), plus only that report's own custom fields. A broken `fields.json` no longer hides the other reports.
- `GET /admin/reports/{report}/fields` lists only the fields in the report, and the new `availableBuiltins` lists the suggested fields the report doesn't have.
- New `POST /admin/reports/{report}/fields/builtin` adds a suggested field to a report.
- `DELETE /admin/reports/{report}/fields/{key}` acts by kind: a custom field is deleted from its report and leaves a tombstone there; a builtin field is taken out of the report and can be added again; core fields and, in EUDR, the EUDR minimum are refused.
- `PATCH` (Activo) and `PUT` act only on the fields in the report (404 otherwise); `PATCH` no longer adds a field to the report. Reordering sends only the fields in the report.
- Every write of a report's fields writes one file: `fields.json` for EUDR, the report's own entry for any other report.
- The custom-field cap (10) and the label rules apply per report. A new custom key stays unique in the whole country, so a farm drawn under one report never meets another report's field under the same key.
- `POST /farms/parse` drops, instead of refusing, a custom key that belongs (live or deleted) to another report of the country, as it dropped a catalogue key the chosen report left out.
- Contract: `AdminUploadFields.availableBuiltins`, `BuiltinFieldAdd`, and updated descriptions; `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` regenerated together.

## Non-goals

- The admin page and its texts (`report-own-fields-admin-web`), and the upload page's report section (`report-type-own-section`).
- Moving EUDR's fields out of `fields.json`, or changing `fields.json` for countries that never remove a builtin.
- Migrating or rewriting old-shape `reports.json` files: the demo copy is reset by hand.
- Copying fields from one report to another, or sharing a custom field between reports.
- Changing the parse refusals, the template, the readers or the PDF: they already read only the chosen report's fields.
- Any `docs/` page: the documenter writes it over the settled batch.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-types`: a stored report owns its fields; effective fields no longer depend on `fields.json`; admin listing, report deletion, field writes and upload validation follow.
- `upload-fields`: field kinds, the `removed` flag of `fields.json`, the admin list (`availableBuiltins`), create, edit, reorder, shared rules and delete act per report; new requirements to add a builtin field to a report and to take it out.
- `admin-deletion`: a custom field deleted from a report other than EUDR leaves its tombstone in that report's `fields`.

## Impact

- API: `app/modules/layers/fields.py`, `layers/reports.py`, `layers/store.py`, `modules/farms/fields.py`, `farms/validations.py`, `modules/maps/reports.py`, `modules/admin/models.py`, `admin/fields.py`, `admin/reports.py`, and their tests.
- Contract: `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` (`pnpm contracts`). The web's type-check needs `report-own-fields-admin-web` (its test factory gains `availableBuiltins`).
- Data: `<CC>/fields.json` may gain `"removed": true` on a builtin; `<CC>/reports.json` report entries hold full field definitions.
