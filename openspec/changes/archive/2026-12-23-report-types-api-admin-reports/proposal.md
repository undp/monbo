## Why

`report-types-api-read` stores report types and serves them, but only a hand edit of the share can create one. A country's admin must be able to create, rename, publish and delete its report types from the admin, scoped to its own country like every other admin route (CLAUDE.md, Security).

## What Changes

- New admin routes under `/admin/reports`, all scoped to the session's country:
  - `GET` lists the reports (EUDR first), the file's problems and the cap;
  - `POST` creates a report from its Spanish and English name and description: it starts **unpublished**, with only the fixed fields;
  - `PUT /{id}` edits a report's name and description, EUDR's included;
  - `PATCH /{id}` publishes or unpublishes a report (never EUDR);
  - `DELETE /{id}` turns a report into a tombstone that reserves its id (never EUDR).
- A cap of **10 reports per country, EUDR included**; tombstones don't count.
- Report ids come from the Spanish name like category ids ("Certificación orgánica" → `certificacion_organica`, then `_2`…), never `eudr` or `new`. The id-making code moves to a shared helper used by categories and reports.
- Coded refusals (`ReportRefusal`): `reports_cap` and `report_name_used` (a name equal to another report's in either language).
- `LayerStore.update_reports`: one locked read-modify-write that keeps every entry it doesn't touch as stored (tombstones, rejected entries, unknown keys) and never overwrites an unreadable file (409).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-types`: adds the administration of report types (list, create, edit, publish, delete, cap, refusals).

## Impact

- API: new `app/modules/admin/reports.py`, models in `app/modules/admin/models.py`, `app/modules/admin/__init__.py`, `app/modules/layers/store.py`, new `app/utils/slugs.py` (and `app/modules/admin/categories.py` uses it).
- Contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (additive).
- No web change yet (`report-types-admin-web-reports`).
