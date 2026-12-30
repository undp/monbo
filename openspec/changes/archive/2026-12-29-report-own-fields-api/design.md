## Context

First change of a three-change iteration on draft PR #318 (`demo/report-types`, base `feat/relax-upload-fields`). Order:

1. `report-own-fields-api` (this change): the API's per-report fields and contract.
2. `report-own-fields-admin-web`: the admin's report page lists only the report's fields, with «Agregar campo».
3. `report-type-own-section`: the upload step's report type select in its own section.

How it works today (every line opened in this run):

- `fields.json` is the country's field catalogue **and** the EUDR report (`apps/api/app/modules/layers/fields.py:1-22`). A builtin it doesn't list is appended enabled with its defaults (`fields.py:234-241`, `_ordered`). A builtin can't be a tombstone (`fields.py:282-286`). Builtin entries are `_StoredBuiltin` (`fields.py:91-109`), custom ones `_StoredCustom` (`fields.py:112-126`). Every stored model ignores unknown keys (`fields.py:66-69`), and so does the release in production (`git show origin/main:apps/api/app/modules/layers/fields.py`, line 63). Validation is all-or-nothing (`fields.py:263-303`).
- A stored report item is only an id and flags; its definition comes from the catalogue (`apps/api/app/modules/layers/reports.py:76-83`). `report_fields` lists **every** catalogue field, the unlisted builtin and custom ones with every flag false (`reports.py:208-243`). That is why a new report's admin page shows the six builtins with the red chip «No está en este informe». Creation itself stores only the core fields (`apps/api/app/modules/admin/reports.py:250-260`).
- A broken catalogue hides every stored report (`reports.py:266`), and the admin lists them with no fields (`admin/reports.py:92-103`).
- The field admin routes (`apps/api/app/modules/admin/fields.py`): `_scope` (`417-437`) answers 409 for a stored report when the catalogue is broken (`424-429`); `create_field` writes the custom field to `fields.json`, disabled unless EUDR, then adds it to the report (`467-536`); `reorder_fields` asks for every catalogue id and writes every id into the stored list (`584-626`, through `with_field_order`, `reports.py:302-314`); `set_field_enabled` adds an unlisted field to the report (`741-793`, `with_field_flags`, `reports.py:293-299`); `delete_field` tombstones the catalogue entry and strips the key from every report (`796-841`, `without_field`, `reports.py:317-333`) and refuses builtins (`813-816`).
- The upload reads a report's fields and the country's deleted keys (`apps/api/app/modules/layers/store.py:1189-1206`) and refuses an `attributes` key that is neither a custom field of the report's list nor deleted (`apps/api/app/modules/farms/fields.py:94-101`). Because the list holds every catalogue custom field, a key of another report is dropped today (spec `report-types`, "Uploads are validated against the chosen report").
- The web's PDF plan counts a missing builtin as in the report: "The API never omits a builtin: a missing one counts as in the report." (`apps/web/src/utils/report/farmFields.ts:49-51`). A drawn farm keeps its `attributes` when the user switches report (`apps/web/src/utils/uploadSources.ts:365-384`; spec `manual-farm-entry`, "A drawn farm is checked again when the fields change": "without changing the farm").
- `update_reports` refuses to write a file whose parse has more errors than before (`store.py:669-690`); `update_fields` refuses an invalid result (`store.py:711-748`).

The user's settled answers are in the orchestrator's notes: each report owns its fields; only the five core fields are always there; three switches per row (Activo, Obligatorio, Sale en el PDF), edit and delete; «Agregar campo» offers the suggested fields the report lacks and «Crear campo nuevo»; a custom field is deleted for good from its report and its key stays reserved; a builtin is taken out and can come back; EUDR's minimum can't be removed.

## Goals / Non-Goals

**Goals:**
- A stored report owns its custom fields, its builtin membership and its labels; EUDR stays `fields.json`.
- Builtins can leave and rejoin any report, EUDR included (minimum excepted).
- The public shape of a report's fields doesn't change, so no web reader changes.
- One file per write.

**Non-Goals:**
- The admin page, its texts and the upload section (changes 2 and 3).
- Any migration of `reports.json` or `fields.json`.
- Sharing or copying fields between reports.

## Decisions

### D1. A stored report's `fields` holds full field entries

```json
{"id": "organico", "name": {...}, "description": {...}, "enabled": true,
 "fields": [
   {"id": "id"}, {"id": "producer"}, {"id": "coordinates"},
   {"id": "region", "required": true, "label": {"es": "Departamento", "en": "Department"}},
   {"id": "cert_org", "type": "link", "label": {"es": "Certificado", "en": "Certificate"},
    "enabled": true, "required": false, "in_report": true},
   {"id": "lote", "deleted": true},
   {"id": "area"}, {"id": "documents"}
 ]}
```

- Core item: `{"id"}`; other keys ignored (as in `fields.json`).
- Builtin item: `_StoredReportBuiltin`, new in `layers/fields.py`: `id`, strict `enabled` (default `true`), `required` (default `false`), `in_report` (default `true`), `label` only on `region`/`association` (the validator `_label_only_on_single_columns` moves to this base).
- Custom item: exactly `_StoredCustom`.
- Tombstone: exactly `_StoredDeleted`; a core or builtin id is an error.
- A report is rejected whole when an item is invalid, an id repeats (tombstones included) or it has more than `CUSTOM_FIELDS_MAX` custom fields. The error names the report and the item: `entry 1 ('organico'): field 'color': type: Field required` (the item's id in quotes, so an admin can find it).
- `StoredReportField` goes away; `StoredReport.fields` becomes a raw `list[dict]` (strict list of objects) defaulting to the core ids, and `parse_reports` validates it with D3's parser.

*Why:* the user wants fields that are never shared. Keeping definitions next to the report makes "delete a report" delete its fields, and makes every write one file.
*Rejected:* keeping custom definitions in `fields.json` with an owner tag. A rollback would show them in EUDR as disabled fields of the country, and the 10-field cap would stay country-wide, against the per-report model the user asked for.
*Rejected:* moving EUDR into `reports.json`. A rollback reads `fields.json` as the only configuration (archived `report-types-api-read` D1).

### D2. `removed` on a builtin of `fields.json`

`_StoredBuiltin(_StoredReportBuiltin)` adds `removed: bool = False` (strict) and keeps `_default_required`. The API writes a removed builtin as `{"id": "<id>", "enabled": false, "removed": true}`, in the entry's place, without its label. A release that ignores `removed` reads `enabled: false`: the field stays out. On `productionDate`, `production` and `cropType`, `removed` is ignored like any relaxing flag (`fields.py:15-18`). `FieldsFile` gains `unlisted: frozenset[str]`: the removed builtins.

`_builtin_field` takes `eudr: bool` and must contain these lines verbatim (tests mutate them):

```python
    forced = eudr and entry.id in EUDR_MINIMUM
    removed = isinstance(entry, _StoredBuiltin) and entry.removed and not forced
    enabled = True if forced else entry.enabled and not removed
```

*Why:* unlisted builtins are appended enabled (`fields.py:7-9`), so absence can't mean "out"; a marker is the only backward-compatible signal.
*Rejected:* writing only `enabled: false`. The admin couldn't tell "in the report, Activo off" from "taken out", and the user wants both (a switch and a delete).

### D3. One parser for a report's own fields

`layers/fields.py` gets `parse_report_fields(items: list) -> FieldsFile`, reusing the per-entry builders (`_core_field`, `_builtin_field(..., eudr=False)`, `_custom_field`, the tombstone checks). Its `fields` are, in order: the listed items; the core fields not listed (default order, fixed flags); the builtins not listed (default order, default labels, every flag `false`). `unlisted` holds those builtins; `deleted_keys` the report's tombstones; `errors` one message per problem. The production end date follows the start date as in `parse_fields` (`fields.py:306-310`). `parse_fields` keeps its behaviour, now passing `eudr=True` and filling `unlisted`.

*Why:* identical rules for a custom field wherever it lives, and the public shape stays "every core and builtin once" (`farmFields.ts:49-51`).

### D4. Effective reports no longer read the catalogue for a stored report

`effective_reports(reports, catalogue) -> list[dict]` (the second return value goes away: rejections are `ReportsFile.errors`, already logged once per version by `read_reports`, `store.py:390-393`). Each dict gains `unlisted` and `deleted_keys`. EUDR takes them from `catalogue`. The stored branch must read verbatim:

```python
    for report in reports.reports:
        own = parse_report_fields(report["fields"])
        result.append(
            {
                ...
                "fields": own.fields,
                "unlisted": own.unlisted,
                "deleted_keys": own.deleted_keys,
            }
        )
```

with `for report in reports.reports:` and `"fields": own.fields,` each appearing once in `layers/reports.py`. `report_fields` is deleted. Callers of `effective_reports`: `store.py:1213-1220`, `admin/reports.py:90` and `:139`, `admin/fields.py:431`, and `tests/modules/layers/test_reports.py:174`.

### D5. Keys unique in the country; cap and label rules per report

- New key: `new_field_key` (`admin/fields.py:176-193`) with `taken` = every custom key, live or tombstone, of `fields.json` and of every valid stored report (`_country_keys(store)`, called exactly once in `admin/fields.py`), plus the labels of the target report's fields (as today, `admin/fields.py:502-507`). Creating reads `reports.json` even from EUDR's editor; when it can't be read, 409.
- Cap: 10 custom fields per report (`fields.json`'s for EUDR, the report's items otherwise).
- `_check_label_free` compares against the target report's effective fields only. Create calls it verbatim as `_check_label_free(scope.fields, "", body.label)`.

*Why unique keys:* a drawn farm keeps its `attributes` across a report switch (`uploadSources.ts:365-384`). With per-report keys, another report's `lote` of another type would be validated against the wrong type. The user's "reserved in that report" holds, since a key reserved in the country is reserved in the report.
*Rejected:* keys unique per report only. Cheaper, but makes D6 ambiguous.

### D6. The upload drops other reports' keys

`LayersRoot.country_report` resolves every report through `country_reports(code)` (EUDR always enabled), and must end verbatim with:

```python
        return chosen["fields"], frozenset(known - own)
```

where `known` is every custom key, live or deleted, of every report of the country, and `own` the chosen report's live custom keys. `validate_farm_fields` renames `deleted_keys` to `dropped_keys` (docstring updated): such a key's value is dropped, never refused. A key that no report knows is still `unknown_attribute`.

### D7. Admin routes (contract)

| Route | Body | Response | Refusals |
|---|---|---|---|
| `GET /admin/reports/{r}/fields` | — | `AdminUploadFields`: `fields` = only the fields in the report, in order; `availableBuiltins` = the builtins out of the report, in default order, as `GET /reports` serves them; for a stored report `isDefault: false`, `readable: true`, `errors: []` | 404 report; 409 `reports.json` unreadable |
| `POST …/fields` | `FieldCreate` | 201 `CustomUploadField` | 400 coded (label, cap per report); 409 |
| `PUT …/fields/{key}` | `FieldUpdate` | `UploadField` | 404 key not in the report; 400 as today |
| `PATCH …/fields/{key}` | `EnabledInput` | `UploadField` | 404 key not in the report (never adds); 400 as today |
| `PUT …/fields` | `FieldsOrderInput` (ids in the report) | `AdminUploadFields` | 400 missing/unknown/repeated |
| `POST …/fields/builtin` (new) | `BuiltinFieldAdd {id: BuiltinFieldId}` | 200 `AdminUploadFields` | 400 already in the report; 400 `productionDateEnd` while the report's `productionDate` isn't enabled; 422 not a builtin id; 409 |
| `DELETE …/fields/{key}` | — | `AdminUploadFields` | 400 core; 400 EUDR minimum in `eudr`; 404 key not in the report |

- `_ReportScope` gains `unlisted` and `deleted_keys`. The helper that lists the fields in the report must contain verbatim `if field["id"] not in scope.unlisted]`, and every `PUT`/`PATCH`/`DELETE` lookup and the order check go through it.
- `_scope` keeps reading `catalogue = store.read_fields()` first and keeps the line `if report_id == BUILTIN_REPORT_ID:`; the 409 for a broken catalogue on a stored report (`admin/fields.py:424-429`) goes away.
- Added flags: a module constant written verbatim `_ADDED_FLAGS = {"enabled": True, "required": False, "in_report": True}`, used by `create_field` and the builtin route.
- Add a builtin: the refusal reads `start = _find(scope.fields, "productionDate")` and then, verbatim, `if body.id == "productionDateEnd" and not start["enabled"]:`. EUDR: the entry is replaced by `{"id": id, **_ADDED_FLAGS}` moved to the end of the list. Stored: appended. The already-in-report check is `if body.id not in scope.unlisted:`.
- Delete: core → 400 (`_refuse_core`). Builtin in `eudr` → `_refuse_minimum(scope, key, relaxes=True)` (written verbatim), then the entry becomes `{"id": key, "enabled": False, "removed": True}` (verbatim, in place). Builtin elsewhere → its item is dropped. Custom in `eudr` → `fields.json` tombstone as today. Custom elsewhere → `lambda entry: with_field_deleted(entry, key)` (verbatim), the tombstone in place.
- Create in a stored report: `_write_report` with the verbatim lambda `lambda entry: with_new_field(entry, created)`. `fields.json` is not written.
- Update in a stored report: label, example and flags go to the report's item; `label: null` on `region`/`association` drops the item's label (after the default-label check). `fields.json` is not written.
- Reorder: EUDR stores the listed entries in order, then the removed builtins, then the tombstones. A stored report stores the listed items in order (a core id it didn't list becomes `{"id": key}`), then its tombstones.
- New entry-level helpers in `layers/reports.py` replace `with_field_flags`, `with_field_order` and `without_field`: `with_new_field`, `with_field_changes`, `with_field_order`, `without_field` (drops one item) and `with_field_deleted`.

### D8. One file per write

EUDR writes only `fields.json`; any other report only its own entry of `reports.json`. The two-file sequences of `create_field` and `delete_field` disappear. Each route keeps the store's lock across read, checks and write (`store.locked()`, as today).

### D9. No migration

An old-shape item (`{"id": "lote"}` naming a catalogue field) is an invalid custom item: the report is rejected with an error naming it. `reports.json` only exists in demo data (`~/.monbo-demo/report-types/maps/CO/reports.json`), outside the repo; the orchestrator resets it by hand.

### D10. Contract

`AdminUploadFields.availableBuiltins: list[BuiltinUploadField]` (required, the model already sets `json_schema_serialization_defaults_required`, `admin/models.py:548-561`). `BuiltinFieldAdd(_Strict)` with `id: BuiltinFieldId`. Docstrings: `FieldCreate` ("unique in the country" stays true), `AdminUploadFields` ("the fields in the report"), `AdminReports.catalogueErrors` ("Problems of `fields.json`: the EUDR report then uses the default configuration"), `AdminReport`. `maps/reports.py:19-25` drops "with an invalid `fields.json`". Then `pnpm contracts` regenerates `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` in the same commit.

### Size

17 files (11 production or generated, 6 test files) and 20 tasks, over the 15-file guide. Splitting storage from the admin routes would leave the API suite red in between: the old writers (`with_field_flags` appending `{"id": key, "enabled": False}`) produce items the new parser rejects, so every stored-report admin test fails until the routes change. Two of the 11 are generated by one command.

### Cross-stack wiring

`schema.d.ts` changes here; its consumers (`apps/web/src/api/adminFields.ts`, `apps/web/src/test/factories.ts:294-303`) change in `report-own-fields-admin-web`. The web's type-check fails between the two changes (the factory lacks `availableBuiltins`), as planned.

### Signal tracing

**`removed: true` on a `fields.json` builtin**
- Emitter: `DELETE /admin/reports/eudr/fields/{builtin}` (`admin/fields.py`).
- Consumer: `parse_fields` (`layers/fields.py`) serves the field disabled and puts it in `FieldsFile.unlisted`; `GET /admin/reports/eudr/fields` leaves it out of `fields` and lists it in `availableBuiltins`; `POST …/fields/builtin` clears it.
- State change: the field's effective `enabled`, `required` and `in_report` become false in EUDR; the template, readers and PDF stop asking for it.
- External record: the entry in `<CC>/fields.json` on the share; the admin shows it under «Agregar campo» (change 2).

**A report's field tombstone `{"id": key, "deleted": true}` in `reports.json`**
- Emitter: `DELETE /admin/reports/{r}/fields/{custom}` for a stored report.
- Consumer: `parse_report_fields` puts the key in `deleted_keys`; `_country_keys` treats it as taken; `country_report` puts it in the dropped keys of the upload.
- State change: the field leaves the report; its key is never generated again in the country.
- External record: the report's entry in `<CC>/reports.json`.

## Hazards (one entry per touched file)

- `apps/api/app/modules/layers/fields.py`: all-or-nothing; a non-boolean `removed` makes the whole EUDR configuration fall back to the default (`fields.py:20-21`, `302-303`). The marker must stay ignorable by the production reader (`origin/main` `fields.py:63`, `extra="ignore"`), so the API must write `enabled: false` with it.
- `apps/api/app/modules/layers/reports.py`: a report is rejected whole on any field problem (`reports.py:17-21`); old-shape demo reports become invalid (D9). A report with no `fields` key defaults to the core ids (`reports.py:285-290`), which the new parser must accept.
- `apps/api/app/modules/layers/store.py`: `country_reports` logged each rejection once per code (`store.py:1215-1219`); after D4 that log moves to `read_reports`, so the loop goes. `update_reports` blocks a write that adds parse errors (`store.py:681-683`): a bug in a writer surfaces as a 400, not a corrupt file.
- `apps/api/app/modules/farms/fields.py`: hostile body; `unknown_attribute` is checked before anything else (`fields.py:84-101`). Widening the dropped set must not accept keys no report knows.
- `apps/api/app/modules/farms/validations.py`: the report is read once per country per request (`validations.py:366-388`); keep the cache shape.
- `apps/api/app/modules/maps/reports.py`: its docstring is the OpenAPI description; a stale one fails `python -m app.openapi --check` once regenerated.
- `apps/api/app/modules/admin/models.py`: a response field the API always sends must be required (`tests/test_openapi.py`, CLAUDE.md "The Pydantic models are the contract").
- `apps/api/app/modules/admin/fields.py`: the route is a single `{key}` pattern that admits builtin ids (`admin/fields.py:69-71`); `POST /builtin` doesn't collide because no `POST /{key}` exists. Checks computed from `_scope` run under `store.locked()` (`admin/fields.py:599-623`), so no stale read. History: deletion and tombstones came in PR #268, coded refusals in PR #274.
- `apps/api/app/modules/admin/reports.py`: `_listing`'s catalogue branch (`admin/reports.py:92-103`) and the name check (`:139`) read `effective_reports`; both follow the new signature.
- `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`: generated together or CI fails both jobs (CLAUDE.md).
- `apps/api/tests/modules/layers/test_fields.py`, `layers/test_reports.py`, `farms/test_parse_report.py`, `admin/test_report_fields.py`, `admin/test_fields.py`, `admin/test_reports.py`: they pin the shared-catalogue behaviour (e.g. `admin/test_fields.py:1153-1160` refuses a builtin delete; `admin/test_reports.py:106-116` expects empty stored reports with a broken catalogue). They are rewritten to the new rules, never deleted to go green.

## Risks / Trade-offs

- [A hand-edited `reports.json` repeats a key another report uses] → reports are validated one by one, so it is accepted; D6 then validates the value against the chosen report's type, as any upload. Only the admin guarantees uniqueness.
- [A drawn farm keeps another report's value under a dropped key] → the value is dropped silently, as a disabled field's is today; the farm details never showed it under the new report.
- [Creating from EUDR now reads `reports.json`] → an unreadable file blocks EUDR creation with 409 until it is fixed; acceptable, since the share must be fixed anyway.

## Migration Plan

None in the repo. Rollback to a release before report types: it ignores `reports.json` and reads `removed` builtins as disabled. Rollback within PR #318 is not a deployment concern (draft, demo only).

## Open Questions

None: the user's answers settle every product choice.
