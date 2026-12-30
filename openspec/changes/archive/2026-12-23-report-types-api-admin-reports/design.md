## Context

This is change 2 of the variant B batch (see `report-types-api-read`, design "Context", for the order). After change 1, `<CC>/reports.json` is read by `LayerStore.read_reports` and parsed by `parse_reports` (`apps/api/app/modules/layers/reports.py`, change 1, task 1.3). Nothing writes it yet.

The category admin is the pattern this change follows (`apps/api/app/modules/admin/categories.py`):
- ids come from the Spanish name through `_slug` and `new_category_id` (`admin/categories.py:63-87`), with `RESERVED_CATEGORY_IDS = {deforestation, new}` (`admin/categories.py:58`);
- create, list and delete hold the store's lock (`admin/categories.py:222-250`, `:354-389`);
- a delete refuses the built-in id with 400 (`admin/categories.py:363-366`);
- `LayerStore.put_category` and `delete_category` keep every other entry as stored and refuse to overwrite an unreadable file (`apps/api/app/modules/layers/store.py:505-580`).

Admin routes take no country: `country_store(session)` (`apps/api/app/modules/admin/helpers.py:22-23`) is the session's. The admin router is mounted with the origin check (`apps/api/app/modules/admin/__init__.py:12-25`).

Coded refusals follow `FieldRefusal` / `FieldRefusalResponse` (`apps/api/app/modules/admin/models.py:442-466`).

## Goals / Non-Goals

**Goals:**
- Create, rename, publish, unpublish and delete report types, scoped to the session's country.
- Keep `reports.json` safe to hand-edit and to roll back: never drop what this release can't validate.

**Non-Goals:**
- A report's fields: `report-types-api-admin-fields`. A new report has the core fields only.
- Reordering reports: they keep creation order, EUDR first.
- Repairing a rejected entry through the API: it stays as stored and is fixed on the share. It is listed in `errors`, not as a report.
- Any web change.

## Decisions

### D1. Routes and shapes

All routes are under `/admin/reports`, `Depends(require_admin)`, and reach only the session's country.

| Route | Body | 2xx | Refusals |
|---|---|---|---|
| `GET /admin/reports` | — | 200 `AdminReports` | — |
| `POST /admin/reports` | `ReportCreate` | 201 `AdminReport` | 400 `ReportRefusal` (`reports_cap`, `report_name_used`), 409 unreadable file, 422 shape |
| `PUT /admin/reports/{id}` | `ReportUpdate` (partial: `name`, `description`) | 200 `AdminReport` | 400 `report_name_used`, 404 unknown/deleted/rejected id, 409, 422 |
| `PATCH /admin/reports/{id}` | `EnabledInput` (`admin/models.py:165-168`) | 200 `AdminReport` | 400 for `eudr`, 404, 409 |
| `DELETE /admin/reports/{id}` | — | 200 `AdminReports` | 400 for `eudr`, 404, 409 |

`{id}` is `Annotated[str, Path(pattern=REPORT_ID_PATTERN)]`, so `eudr` reaches the handler and gets a readable 400 rather than a 422.

Models in `admin/models.py`, all with `json_schema_serialization_defaults_required=True`:

```python
class AdminReport(BaseModel):
    id: str; builtin: bool; enabled: bool
    name: LocalizedText; description: LocalizedText
    fields: list[UploadField]           # effective, as GET /reports

class AdminReports(BaseModel):
    reports: list[AdminReport]          # EUDR first, then file order; published or not
    readable: bool                      # reports.json readable
    errors: list[str]                   # reports.json problems + rejected reports, no share path
    catalogueErrors: list[str]          # fields.json problems: then stored reports have fields: []
    reportsMax: int                     # 10

class ReportCreate(_Strict):  name: ReportName; description: ReportDescription
class ReportUpdate(_Strict):  name: ReportName | None = None; description: ReportDescription | None = None
class ReportRefusal(BaseModel): code: Literal["reports_cap", "report_name_used"]; message: str; params: dict[str, str | int]
class ReportRefusalResponse(BaseModel): detail: ReportRefusal | str
```

`ReportName` holds `es` and `en`, 1 to 100 characters each. `ReportDescription` holds `es` and `en`, 0 to 1000 characters each. A shape violation is 422.

### D2. Create: unpublished, with the fixed fields

`POST` appends:

```
{"id": <new id>, "name": …, "description": …, "enabled": false,
 "fields": [{"id": f} for f in DEFAULT_ORDER if f in CORE_FIELD_IDS]}
```

`DEFAULT_ORDER` is `layers/fields.py:166`. The admin then adds the fields the report needs and publishes it.

- *Why unpublished:* a report with only the fixed fields would otherwise reach every public tab of the country at once (decision for Puerta 1).

### D3. Ids from the Spanish name, through a shared helper

`app/utils/slugs.py` gets `new_slug_id(name_es: str, taken: set[str], *, reserved: frozenset[str], fallback: str, max_length: int) -> str`. It is the body of `_slug` and `new_category_id` (`admin/categories.py:63-87`), moved unchanged. `new_category_id` becomes a thin call with `RESERVED_CATEGORY_IDS`, `FALLBACK_CATEGORY_ID` and `CATEGORY_ID_MAX_LENGTH`, so category ids don't change (regression guard).

Reports call it with:
- `reserved = {"eudr", "new"}`;
- `fallback = "report"`;
- `max_length = 50`;
- `taken` = the ids of valid reports, rejected entries (`invalid_ids`) and tombstones (`deleted_ids`).

### D4. Cap and name rules

**Cap.** `POST` answers 400 `reports_cap` (`params: {"max": 10}`) when the country already has 9 live stored reports, published or not, so 10 with EUDR. Tombstones and rejected entries don't count.

**Names.** `POST`, and a `PUT` that changes a name, answer 400 `report_name_used` (`params: {"report": <other id>}`) when either language of the new name equals either language of another live report's name. EUDR's effective name counts. Names are compared trimmed, case-insensitive, with inner spaces collapsed, like `_normalized` in `admin/fields.py:186`.

- *Why:* the public selector shows names only, so two equal names would be indistinguishable.

### D5. Publish, edit and delete

**`PATCH {enabled}`** writes `enabled` on the entry. On `eudr` it is 400 "The EUDR report is always published".

**`PUT` on a stored report** writes the name and description the body sends.

**`PUT` on `eudr`** writes or replaces the stored `{"id": "eudr", "name", "description"}` entry:
- at the start of the file when absent;
- with the texts the body leaves out taken from the effective (built-in or stored) ones, so a partial update never stores half an override.

**`DELETE`:**
- replaces the entry with `{"id": <id>, "deleted": true}` in place and returns the list;
- on `eudr` it is 400 "The EUDR report can't be deleted";
- an unknown, already deleted or rejected id is 404.

Deleting a report never touches `fields.json`. Its custom fields stay in the catalogue for the other reports.

### D6. `LayerStore.update_reports(mutate)` writes the file

It is modelled on `update_fields` (`store.py:602-639`):

1. Read the raw entries with `_read_reports_entries()`:
   - `[]` when the file is missing;
   - `ReportsUnreadable` (→ 409) when it can't be read, isn't JSON or isn't a list.
2. Call `mutate(raw)`.
3. Check with `parse_reports` that the touched entry is valid.
4. Write atomically (`_atomic_write`) and refresh `_reports_cache` with the new `(mtime, size)`.

`mutate` changes only the entry it targets. Every other entry stays byte-for-byte as stored: tombstones, rejected entries and unknown keys (rollback- and hand-edit-safe, `admin-deletion` "Every write SHALL keep the file's tombstones exactly as stored").

### D7. Logging

`Admin created report <id> in <CC>`, `… updated …`, `… published/unpublished …`, `… deleted …`. Only the id and the country, never a name or a description, like `admin/fields.py:427`.

## Data shape, API contract, cross-stack wiring

- **Data shape:** the `reports.json` entry of `report-types-api-read` D2. This change writes it.
- **API contract:** D1.
- **Cross-stack wiring:** generated `schema.d.ts` only. The admin web uses it in `report-types-admin-web-reports`.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/store.py` | A write that rebuilds the file from the validated list drops tombstones and rejected entries; a stale cache read after a same-tick rewrite. | `store.py:602-639` (`update_fields` starts from raw entries), `store.py:631-636`; `openspec/specs/admin-deletion/spec.md` "Every write SHALL keep the file's tombstones" |
| `apps/api/app/modules/admin/reports.py` (new) | A route that takes a country would let an admin reach another country. | CLAUDE.md Security ("A new admin route stays scoped to the token's country"); `admin/helpers.py:22-23` |
| `apps/api/app/modules/admin/models.py` | A response field with a default not marked required fails `test_response_fields_are_all_required`. | `apps/api/tests/test_openapi.py:105-133` |
| `apps/api/app/modules/admin/categories.py` | Moving the slug code must not change any category id (ids are permanent). | `docs/maps.md` "Deleting a category" ("The id stays reserved forever") |
| `apps/api/app/utils/slugs.py` (new) | None known (pure function). | — |
| `apps/api/app/modules/admin/__init__.py` | A router mounted outside `module_router` would skip `check_origin`. | `admin/__init__.py:11-12` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail CI. | CLAUDE.md "A contract change commits…" |
| `apps/api/tests/modules/admin/test_reports.py` (new) | None known. | — |

## Risks / Trade-offs

- [A report published with too few fields.] → It starts unpublished (D2), and the admin's editor shows what the report asks for before publishing (`report-types-admin-web-reports`).
- [An admin deletes a report while public tabs use it.] → Those tabs' uploads get `unknown_report` (`report-types-api-parse`) and are told to reload.

## Migration Plan

Additive routes. **Rollback:** older releases ignore `reports.json`, and the admin's «Informes» page disappears with them.

## Signal tracing

N/A: no marker, verdict or state that another stage acts on.
