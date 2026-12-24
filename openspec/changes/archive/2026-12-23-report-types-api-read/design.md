## Context

This is the first change of the variant B batch (report types, "Informes"), stacked on draft PR #315 (`feat/relax-upload-fields`). Batch order:

1. `report-types-api-read` (this change): storage and `GET /reports`.
2. `report-types-api-admin-reports`: `/admin/reports` (create, edit, publish, delete).
3. `report-types-api-admin-fields`: `/admin/reports/{report}/fields/*` replaces `/admin/fields/*`.
4. `report-types-api-parse`: the EUDR minimum on read and `POST /farms/parse?report=`.
5. `report-types-web-data`: the web loads reports and keeps the chosen one.
6. `report-types-web-recheck`: drawn farms are checked again when the fields change.
7. `report-types-web-upload`: the selector, and sending the report with the upload.
8. `report-types-web-files`: file names per report.
9. `report-types-landing`: the start page's card 1 without «Descargar plantilla».
10. `report-types-web-results`: farm details and exports follow the farms' report.
11. `report-types-pdf`: the PDF follows the farms' report and names it.
12. `report-types-usage-events`: events record the report id.
13. `report-types-admin-web-editor`: the admin's per-report field editor.
14. `report-types-admin-web-reports`: the admin's «Informes» page.

Today a country's upload configuration is one file:

- `fields.json` is read by `LayerStore.read_fields` (`apps/api/app/modules/layers/store.py:343-378`). It is cached on `(mtime, size)`, and an I/O error is not cached.
- It is validated all-or-nothing by `parse_fields` (`apps/api/app/modules/layers/fields.py:254-306`), which returns a `FieldsFile` (`layers/fields.py:134-145`).
- It is served by `GET /fields` (`apps/api/app/modules/maps/fields.py:13-29`) through `LayersRoot.country_fields` (`store.py:1069-1078`). An unregistered or disabled country gets the default (`store.py:1072-1073`).

The built-in category is the pattern for a built-in default. `effective_categories` adds `DEFAULT_CATEGORY` first when the file doesn't define `deforestation` (`apps/api/app/modules/layers/categories.py:207-216`). `parse_categories` validates entry by entry and keeps tombstones as `deleted_ids` (`categories.py:120-177`).

## Goals / Non-Goals

**Goals:**
- Store report types per country without changing `fields.json` or invalidating any existing file.
- Serve every country's enabled reports, with their effective fields, in one public call.
- Keep `GET /fields` answering exactly as today.

**Non-Goals:**
- Any write: the admin routes come in changes 2 and 3.
- The EUDR minimum (change 4). Until then the EUDR report's fields are exactly `fields.json`'s effective fields, relaxed or not.
- `POST /farms/parse` (change 4), the web (changes 5 to 11, 13 and 14) and usage events (change 12).
- Filtering layers or categories by report type: every layer can be analysed with any report.

## Decisions

### D1. A new `reports.json`; `fields.json` stays the catalogue and the EUDR layout

`<CC>/reports.json` holds the report types. `fields.json` keeps its exact shape and meaning: the catalogue of field definitions and the EUDR report's order and flags.

- A custom field's `id`, `type`, `label` and `example` are stored once, in `fields.json`.
- So are the `region` and `association` label overrides.
- A custom field that only another report uses sits in `fields.json` with `"enabled": false`, which is "not in the EUDR report".

- *Why:* no migration and a safe rollback. Every release before this batch reads `fields.json` as the country's only configuration, which is exactly the EUDR report. A rollback loses the other reports, and nothing else changes. The custom-field cap of 10 (`CUSTOM_FIELDS_MAX`, `layers/fields.py:57`) stays country-wide, so an older release never sees more than 10 custom entries. An older release rejects more than 10 with "the whole default" (`layers/fields.py:288-292`).
- *Rejected:* moving every report, EUDR included, into `reports.json` and migrating `fields.json` into it. A rollback would then read a `fields.json` frozen at migration time, silently different from what the admin last saved.
- *Rejected:* extending `fields.json` into an object. Every older release rejects a non-list `fields.json` and gives the country the default (`layers/fields.py:257-258`).

### D2. The file's shape

```json
[
  {"id": "eudr", "name": {"es": "…", "en": "…"}, "description": {"es": "…", "en": "…"}},
  {"id": "organico",
   "name": {"es": "Certificación orgánica", "en": "Organic certification"},
   "description": {"es": "…", "en": "…"},
   "enabled": true,
   "fields": [
     {"id": "producer"}, {"id": "id"}, {"id": "coordinates"},
     {"id": "cropType", "enabled": true, "required": false, "in_report": true},
     {"id": "lote", "enabled": true, "required": true, "in_report": true},
     {"id": "area"}, {"id": "documents"}
   ]},
  {"id": "old_report", "deleted": true}
]
```

**Stored models:** strict, `extra="ignore"`, like `_Stored` in `layers/fields.py:61-64`.

- `id` matches `REPORT_ID_PATTERN = r"^[a-z][a-z0-9_]{0,49}$"`, the category id pattern (`categories.py:35`).
- `name`: `es` and `en`, each 1 to `NAME_MAX_LENGTH` (100) characters.
- `description`: `es` and `en`, each 0 to `DESCRIPTION_MAX_LENGTH` (1000) characters. Both limits are reused from `categories.py:45-46`.
- `enabled`: a strict bool, defaulting to `true`.
- `fields`: a list of field entries, defaulting to the core fields in default order.

**A field entry** in a report has an `id` and the optional strict flags `enabled` (default `true`), `required` (default `false`) and `in_report` (default `true`). `label`, `type` and `example` on it are ignored: definitions live in the catalogue.

**The stored `eudr` entry** may carry only `name` and `description`. Other keys are ignored: its fields are `fields.json`'s, and it is always enabled.

### D3. Validation is per entry, like `categories.json`; a report's field list is all-or-nothing

`parse_reports(content, catalogue: FieldsFile) -> ReportsFile` follows `parse_categories`.

**Not a list, not JSON, or unreadable:** the file is unreadable (`readable: false`). Only the built-in EUDR report is served, with the built-in texts.

**Per entry:**
- An invalid entry, or a repeated id (tombstones included), is rejected alone. Its id goes to `invalid_ids` and one error is recorded. The other reports are served.
- An `eudr` entry with `deleted` is an error ("the eudr report can't be deleted") and is ignored: EUDR is still served.
- An invalid stored `eudr` entry is an error, and EUDR keeps the built-in texts. Unlike the category, nothing numeric depends on it, so falling back to the built-in texts is safe.
- A valid tombstone goes to `deleted_ids`.

**Within a non-EUDR entry**, the field list is checked against the catalogue:
- An `id` that is core, builtin or a live catalogue custom key is a valid reference.
- An `id` the catalogue has as a tombstone (`FieldsFile.deleted_keys`) is dropped without an error. This is the read-side half of D6 in `report-types-api-admin-fields`.
- Any other `id`, a repeated `id` or a non-boolean flag makes the whole report invalid. Dropping one entry would silently change the report's template, the same reasoning as `layers/fields.py:15-16`.

**When the catalogue is not usable** (`fields.json` invalid or unreadable, i.e. `FieldsFile.errors` not empty), every non-EUDR report is unavailable. The public gets only EUDR on the default configuration, as today. The reports' own entries are not rejected: they come back as soon as `fields.json` is fixed.

- *Why:* their custom fields can't be resolved, and serving them without their custom fields would hide required columns.

**No cap is checked on read.** The cap of 10 is enforced when the admin creates a report (`report-types-api-admin-reports`). A hand edit with more is served.

### D4. The EUDR report is built-in and synthesized

`BUILTIN_REPORT_ID = "eudr"`, with these texts:
- name: es «Debida diligencia EUDR», en "EUDR due diligence";
- description: es «Los datos que pide el Reglamento europeo de deforestación (EUDR): fecha de producción, producción y tipo de cultivo.», en "The data the EU Deforestation Regulation (EUDR) asks for: production date, production and crop type."

`effective_reports(reports: ReportsFile, catalogue: FieldsFile) -> list[dict]` returns:
- EUDR first, with `fields = catalogue.fields` and the stored texts when a valid `eudr` entry exists, else the built-in ones;
- then the valid stored reports in file order.

Each report is `{"id", "builtin", "name", "description", "enabled", "fields"}` (snake_case fields as `parse_fields` returns them). EUDR's `enabled` is always `true`.

### D5. The effective fields of a non-EUDR report

`report_fields(entry_fields, catalogue) -> list[dict]`:

1. The listed entries, in order:
   - a core one is the core field as `parse_fields` builds it (enabled, fixed `required`);
   - a builtin or custom one copies its definition from the catalogue (`label`, plus `type` and `example` for a custom one). It takes the entry's flags, with `required` and `in_report` effective only while enabled, as `_builtin_field` does (`layers/fields.py:180-189`).
2. The catalogue fields the report doesn't list, in catalogue order: core ones enabled with their flags; builtin and custom ones with `enabled`, `required` and `in_report` all `false`.
3. The end date follows the start date (`layers/fields.py:296-301`). While the report's `productionDate` is disabled, its `productionDateEnd` is disabled too.

So every report's list has every catalogue field once, in the `UploadField` shape the web already reads.

- *Why:* membership is `enabled`, and the readers, the template, the manual form, the report and the exports already handle a disabled field.

### D6. `GET /reports?country=CC`

- **Request:** `country` matches `COUNTRY_CODE_PATTERN` (`apps/api/app/models/maps.py:6`). A malformed code is 422, like `/fields`.
- **Response 200:** `list[UploadReport]`, the enabled reports of `effective_reports`, EUDR first.

```python
class UploadReport(BaseModel):          # app/models/reports.py
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)
    id: str
    builtin: bool = Field(description="The EUDR report every country has")
    name: LocalizedText
    description: LocalizedText
    fields: list[UploadField]
```

`fields` goes through `to_public_field` (`apps/api/app/modules/maps/helpers.py:115-133`).

**Which reports a country gets** (`LayersRoot.country_reports(code)`):
- an unregistered or disabled country, or the flat layout, gets only EUDR on the default fields, mirroring `country_fields_file` (`store.py:1069-1074`);
- otherwise it reads `country_store(code).read_fields()` and `read_reports()`.

The route never answers 500 because of either file.

- *Why the web gets no copy of the id:* `builtin` tells it which report is the default, as the categories spec forbids a web copy of `deforestation` (`openspec/specs/layer-categories/spec.md`, "The contract documents the default category").

### D7. `GET /fields` stays as the EUDR report's view

It answers exactly as today. Only its docstring changes (`maps/fields.py:17-26`): it is the EUDR report's fields, kept for tabs opened before the deploy. The web stops calling it in `report-types-web-data`.

- *Rejected:* removing it. A tab opened before the deploy would lose its template download until reloaded.

### D8. Store: `read_reports` mirrors `read_categories`

- `LayerStore.reports_path` (`self.root / REPORTS_FILENAME`).
- `read_reports()` returns a `ReportsFile`, cached on `(mtime, size)` with its own `_reports_cache` and `_reports_read_error`. It uses the lock and the logging of `read_categories` (`store.py:293-341`): each problem is logged once per version, and an I/O error is never cached.

`parse_reports` needs the catalogue, so the cache holds the *raw validated entries*. The catalogue check (D3) runs on every call against the current `read_fields()`. A change to `fields.json` alone then never serves a stale report.

## Data shape, API contract, cross-stack wiring

- **Data shape:** D2.
- **API contract:** D6. `GET /reports`: 200 `list[UploadReport]`, 422 for a malformed country, never 500 for a country's files.
- **Cross-stack wiring:** only the generated `schema.d.ts` (new `UploadReport` schema and `/reports` path). No web code reads it until `report-types-web-data`.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/store.py` | A rewrite in the same mtime tick with the same size is read back from a stale cache; an I/O error cached would stick. | `store.py:631-636` (comment "never read back a stale cached version"), `store.py:343-350` docstring |
| `apps/api/app/modules/layers/reports.py` (new) | Serving a report whose custom fields can't be resolved (broken `fields.json`) hides its required columns. D3 hides it instead. | `docs/maps.md`, "When the file is broken" (all-or-nothing rationale) |
| `apps/api/app/models/reports.py` (new) | A response field with a default that isn't marked required in the OpenAPI fails `test_response_fields_are_all_required`. | `apps/api/tests/test_openapi.py:105-133`; CLAUDE.md "A field the response always sends is required" |
| `apps/api/app/modules/maps/reports.py` (new) | A 500 on a broken country file would take the upload step down. Every read path returns the default instead. | `maps/fields.py:22-26` docstring, `openspec/specs/upload-fields/spec.md` "Public fields route" |
| `apps/api/app/modules/maps/__init__.py` | None known. | — |
| `apps/api/app/modules/maps/fields.py` | Docstring only; none known. | — |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs. | CLAUDE.md "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/api/tests/modules/layers/test_reports.py` (new) | The cache key is `(mtime, size)`: a test rewriting a file in the same tick must bump mtime, as `write_fields` does. | `apps/api/tests/modules/layers/test_fields.py:58-63` |

## Risks / Trade-offs

- [Two files describe one report, so they can disagree.] → D3 checks every report against the current catalogue on every read, and drops only tombstoned references.
- [`fields.json` is broken.] → Every non-EUDR report disappears from the public until it is fixed. This is the existing "fix it on the share" behaviour, now covering more.
- [A hand-edited `reports.json` over the cap is served.] → Accepted: the cap is an admin guard, like the categories' lack of one.

## Migration Plan

None: a country without `reports.json` has only the EUDR report, equal to today's configuration. **Rollback:** older releases never read `reports.json`, so nothing to do. The other reports disappear until the release is back.

## Signal tracing

N/A: this change introduces no marker, verdict or state that a later stage acts on.
