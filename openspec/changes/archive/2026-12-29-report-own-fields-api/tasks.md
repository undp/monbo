Groups 1–5 write disjoint files; group 6 writes test files only. Run API commands from `apps/api`. Mutants run from the repository root with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`; each `--find` must match exactly one site, which is why design D2, D4, D5, D6 and D7 give some lines verbatim. A **fix tripwire** must be seen red on the pre-change tree before the fix; a **regression guard** is falsified by its mutant on the post-change tree. Don't edit anything under `apps/web` but the generated `schema.d.ts`: the web's type-check comes back with `report-own-fields-admin-web`.

## 1. A report's own fields (storage)

Files: apps/api/app/modules/layers/fields.py, apps/api/app/modules/layers/reports.py

- [x] 1.1 `layers/fields.py`, per design D2 and D3:
  - split `_StoredBuiltin` into `_StoredReportBuiltin` (flags with report defaults, `label` validator) and `_StoredBuiltin(_StoredReportBuiltin)` (adds strict `removed: bool = False` and keeps `_default_required`);
  - give `_builtin_field` the `eudr: bool` parameter with the three verbatim lines of D2;
  - add `FieldsFile.unlisted: frozenset[str] = frozenset()`; `parse_fields` fills it with the removed builtins (the minimum never);
  - add `parse_report_fields(items) -> FieldsFile` per D3, reusing the entry builders and the tombstone rules, with one error per problem naming the item's id in quotes, the 10-custom cap and the end-date rule;
  - rewrite the module docstring: `fields.json` is the EUDR report, not a catalogue other reports read.
- [x] 1.2 `layers/reports.py`: drop `StoredReportField`; make `StoredReport.fields` a strict list of objects defaulting to the core ids; in `parse_reports`, validate each stored report's `fields` with `parse_report_fields` and reject the report whole on any error, prefixing each message with the entry's `where` (D1). Rewrite the module docstring (a stored report owns its fields; parsing checks them; no catalogue reference).
- [x] 1.3 `layers/reports.py`: delete `report_fields`; make `effective_reports` return only the list, with the stored loop of D4 verbatim (`for report in reports.reports:` and `"fields": own.fields,` once each in the file) and `unlisted` and `deleted_keys` on every report dict (EUDR's from the catalogue). No guard on `catalogue.errors` for stored reports.
- [x] 1.4 `layers/reports.py`: replace `with_field_flags`, `with_field_order` and `without_field` with the entry-level helpers of D7 (`with_new_field`, `with_field_changes`, `with_field_order`, `without_field`, `with_field_deleted`), each with a docstring. Tombstones stay after the reordered items; a core id the entry didn't list is written `{"id": key}`.

## 2. Upload validation

Files: apps/api/app/modules/layers/store.py, apps/api/app/modules/farms/fields.py, apps/api/app/modules/farms/validations.py, apps/api/app/modules/maps/reports.py

- [x] 2.1 `layers/store.py`: rewrite `country_report` per D6, ending verbatim with `return chosen["fields"], frozenset(known - own)` and keeping `None` for an unknown or unpublished report; adapt `country_reports` to the new `effective_reports` signature and drop its per-error log loop (`read_reports` logs them).
- [x] 2.2 `farms/fields.py`: rename `validate_farm_fields`'s `deleted_keys` to `dropped_keys` and update its docstring (keys of other reports and deleted keys are dropped, never refused); `farms/validations.py` passes it through unchanged otherwise. `maps/reports.py`: drop "with an invalid `fields.json`" from `get_reports`' docstring (D10).

## 3. Admin contract

Files: apps/api/app/modules/admin/models.py

- [x] 3.1 Add `AdminUploadFields.availableBuiltins: list[BuiltinUploadField]` and `BuiltinFieldAdd(_Strict)` (`id: BuiltinFieldId`), and update the docstrings and descriptions listed in D10.

## 4. Admin routes

Files: apps/api/app/modules/admin/fields.py, apps/api/app/modules/admin/reports.py

- [x] 4.1 `admin/fields.py`: give `_ReportScope` `unlisted` and `deleted_keys`; remove the stored-report 409 on a broken catalogue, keeping `catalogue = store.read_fields()` first and the line `if report_id == BUILTIN_REPORT_ID:`; add the in-report helper with `if field["id"] not in scope.unlisted]` verbatim; make `list_fields` return only those fields plus `availableBuiltins`, and for a stored report `isDefault: false`, `readable: true`, `errors: []`. Rewrite the module docstring (one file per write; no shared catalogue).
- [x] 4.2 `create_field` per D5 and D7: `_country_keys(store)` called once (409 when `reports.json` can't be read), `_check_label_free(scope.fields, "", body.label)` verbatim, the per-report cap, flags from the verbatim `_ADDED_FLAGS = {"enabled": True, "required": False, "in_report": True}`, and for a stored report `_write_report` with the verbatim lambda `lambda entry: with_new_field(entry, created)`, never writing `fields.json`. Update its docstring.
- [x] 4.3 `update_field`, `set_field_enabled` and `reorder_fields` per D7: look keys up among the fields in the report (404 otherwise; `PATCH` never adds); a stored report's label, example and flags go to its item through `with_field_changes`; the order check uses the fields in the report; EUDR keeps removed builtins and tombstones after the order. Update their docstrings.
- [x] 4.4 New `POST /builtin` route (`add_builtin_field`, body `BuiltinFieldAdd`, `response_model=AdminUploadFields`, docstring) per D7, with the verbatim checks `if body.id not in scope.unlisted:` and, after `start = _find(scope.fields, "productionDate")`, `if body.id == "productionDateEnd" and not start["enabled"]:`.
- [x] 4.5 `delete_field` per D7: core 400; builtin in `eudr` after the verbatim `_refuse_minimum(scope, key, relaxes=True)` becomes the verbatim `{"id": key, "enabled": False, "removed": True}`; builtin elsewhere `without_field`; custom in `eudr` the `fields.json` tombstone; custom elsewhere `lambda entry: with_field_deleted(entry, key)` verbatim. No write touches the other file. Update its docstring.
- [x] 4.6 `admin/reports.py`: follow the new `effective_reports` in `_listing` and `_name_used`; drop `_listing`'s catalogue-error branch (stored reports keep their fields); update the docstrings of `list_reports` and `delete_report` (its fields go with it).

## 5. Contracts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 5.1 Run `pnpm contracts` from the root and commit both generated files with the models. Done when `uv run python -m app.openapi --check` passes.

## 6. Tests

Files: apps/api/tests/modules/layers/test_fields.py, apps/api/tests/modules/layers/test_reports.py, apps/api/tests/modules/farms/test_parse_report.py, apps/api/tests/modules/admin/test_report_fields.py, apps/api/tests/modules/admin/test_fields.py, apps/api/tests/modules/admin/test_reports.py

- [x] 6.1 `layers/test_fields.py`, **fix tripwires** for "Per-country fields file" (`removed`): `{"id": "region", "removed": true}` (no `enabled`) is served disabled and is in `FieldsFile.unlisted`; `removed` on `cropType` is ignored and the file is valid; `"removed": "yes"` makes the file invalid with an error naming the entry; the entry the API writes, read with `removed` popped (a reader that ignores it), gives `region` disabled. Mutant: `--file apps/api/app/modules/layers/fields.py --find 'entry.enabled and not removed' --replace 'entry.enabled' --test apps/api/tests/modules/layers/test_fields.py`.
- [x] 6.2 `layers/test_reports.py` and `admin/test_reports.py`, **fix tripwires** for "Per-country reports file", "Effective fields of a report" and "List reports for administration": an inline custom item is served with its own label and type and is absent from `GET /fields`; EUDR's custom field is absent from `organico`; a report with no `fields` lists the six builtins disabled; an item `{"id": "lote"}` without definition rejects the report with an error naming `organico` and `lote`; 11 custom items reject it; a report's field tombstone is not listed; a report's own `region` label; a broken `fields.json` leaves `organico` served in `GET /reports` and listed with its fields in `GET /admin/reports`. Rewrite `test_catalogue_errors_list_the_stored_reports_without_fields` and the `effective_reports` call at `test_reports.py:174` to the new behaviour. Mutants: `--file apps/api/app/modules/layers/reports.py --find '"fields": own.fields,' --replace '"fields": catalogue.fields,' --test apps/api/tests/modules/layers/test_reports.py`, and `--file apps/api/app/modules/layers/reports.py --find 'for report in reports.reports:' --replace 'for report in ([] if catalogue.errors else reports.reports):' --test apps/api/tests/modules/admin/test_reports.py`.
- [x] 6.3 `farms/test_parse_report.py`: **fix tripwires** — `organico`'s required inline `cert_org` is refused empty with `field_required` under `report=organico`; with a broken `fields.json`, `report=organico` still parses. **Regression guards** — EUDR's `lote` under `organico` is dropped (the existing test, rewritten to the inline shape); `organico`'s `cert_org` under EUDR is dropped; a key deleted by `organico` is dropped under EUDR; `color`, known to no report, is `unknown_attribute`. Mutant: `--file apps/api/app/modules/layers/store.py --find 'frozenset(known - own)' --replace 'chosen["deleted_keys"]' --test apps/api/tests/modules/farms/test_parse_report.py`.
- [x] 6.4 `admin/test_report_fields.py`, rewritten to the new shape (inline customs via `custom()`), **fix tripwires** for "List a country's fields for administration", "Edit a field", "Reorder a country's fields" and "Writes of a report's fields":
  - a new `organico` lists the five core fields and the six `availableBuiltins`; EUDR's `lote` appears in neither;
  - `PATCH` or `PUT` on a builtin out of `organico` is 404 and the entry is unchanged;
  - a `region` label put in `organico` goes to its item, `fields.json` byte-for-byte unchanged;
  - an order of the five core ids is 200; adding `cropType` to it is 400 naming it;
  - with a broken `fields.json`, `PATCH cropType` in an `organico` that has it succeeds.

  Mutants: `--file apps/api/app/modules/admin/fields.py --find 'if field["id"] not in scope.unlisted]' --replace ']' --test apps/api/tests/modules/admin/test_report_fields.py`, and `--file apps/api/app/modules/admin/fields.py --find 'if report_id == BUILTIN_REPORT_ID:' --replace 'if report_id == BUILTIN_REPORT_ID or catalogue.errors:' --test apps/api/tests/modules/admin/test_report_fields.py`.
- [x] 6.5 `admin/test_report_fields.py`, **fix tripwires** for "Create a custom field", "Add a builtin field to a report", "Take a builtin field out of a report" and "Delete a custom field" in `organico`:
  - create writes the definition to the entry, `fields.json` byte-for-byte unchanged;
  - «Lote» in `organico` while EUDR has `lote` labelled «Lote» is 201 with key `lote_2`;
  - with 10 custom fields in EUDR, a creation in `organico` is 201, and an 11th in `organico` is 400 `custom_fields_cap`;
  - adding `region` appends it enabled, optional and in the report; adding `productionDateEnd` without `productionDate` is 400;
  - deleting `cropType` drops its item;
  - deleting `cert_org` leaves the tombstone at its position, and a new «Cert org» then gets `cert_org_2`;
  - `PUT`, `PATCH` and `DELETE` on it afterwards are 404.

  Mutants: `--file apps/api/app/modules/admin/fields.py --find 'lambda entry: with_new_field(entry, created)' --replace 'lambda entry: entry["fields"]' --test apps/api/tests/modules/admin/test_report_fields.py`; `--find '_check_label_free(scope.fields, "", body.label)' --replace '_check_label_free(scope.catalogue.fields, "", body.label)'`; `--find '_country_keys(store)' --replace 'set()'`; `--find 'and not start["enabled"]' --replace 'and False'`; `--find 'lambda entry: with_field_deleted(entry, key)' --replace 'lambda entry: without_field(entry, key)'`. All on `apps/api/app/modules/admin/fields.py`, each with `--test apps/api/tests/modules/admin/test_report_fields.py`.
- [x] 6.6 `admin/test_fields.py` (EUDR): rewrite `test_a_builtin_field_is_refused`. **Fix tripwires** — deleting `region` or `association` from `eudr` is 200 and stores exactly `{"id": <key>, "enabled": false, "removed": true}` in place, the field moves to `availableBuiltins` and `GET /fields` returns it disabled; adding it back stores it last, enabled, not required and in the report; posting `region` while it is in EUDR is 400; reordering `eudr` keeps the removed entry and the tombstones after the order. **Regression guard** — deleting `cropType`, `production` or `productionDate` from `eudr` is 400 naming the EUDR minimum and the file is unchanged. Mutants (all `--file apps/api/app/modules/admin/fields.py --test apps/api/tests/modules/admin/test_fields.py`): `--find '"enabled": False, "removed": True}' --replace '"removed": True}'`; `--find '_ADDED_FLAGS = {"enabled": True, "required": False' --replace '_ADDED_FLAGS = {"enabled": True, "required": True'`; `--find 'if body.id not in scope.unlisted:' --replace 'if False:'`; `--find '_refuse_minimum(scope, key, relaxes=True)' --replace '_refuse_minimum(scope, key, relaxes=False)'`.
- [x] 6.7 Done when, from `apps/api`, `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` and `uv run python -m app.openapi --check` pass, and every mutant above was run and reported FALSIFIED.
