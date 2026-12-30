Group 1 and group 2 write disjoint files. Group 3 writes generated files only. Groups 4–5 write test files only. Run every API command from `apps/api`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Report helpers

Files: apps/api/app/modules/layers/reports.py

- [x] 1.1 Add `EUDR_MINIMUM = frozenset({"productionDate", "production", "cropType"})`.
- [x] 1.2 Add pure helpers over a raw report entry, each returning a new list and leaving other entries untouched:
  - `with_field_flags(entry, key, changes)`: set flags, appending `{"id": key, ...}` when unlisted;
  - `with_field_order(entry, order, effective)`: every id listed, out-of-report ones as `{"id": x, "enabled": false}`, stored flags kept;
  - `without_field(entries, key)`: drop `key` from every report entry's `fields`, tombstones and rejected entries left as stored (design D2). Write the filter exactly as `[item for item in fields if item.get("id") != key]` (the mutant in 5.4 targets it).

## 2. Routes per report

Files: apps/api/app/modules/admin/fields.py, apps/api/app/modules/admin/__init__.py

- [x] 2.1 In `admin/__init__.py`, mount `fields_router` at `prefix="/admin/reports/{report_id}/fields"` instead of `/admin/fields` (`admin/__init__.py:21-23`), inside `module_router`.
- [x] 2.2 In `admin/fields.py`, add `ReportId`, `_ReportScope` and `_scope(session, report_id)` (design D1), and a `report_id: ReportId` parameter on every route. An unknown, deleted or rejected report is 404. `ReportsUnreadable` on a non-EUDR write is 409, with the same wording as `_write` (`admin/fields.py:341-351`).
- [x] 2.3 `list_fields`: the report's effective list (`report_fields` for a stored report, the catalogue for `eudr`) in `AdminUploadFields`, with the catalogue's `isDefault`, `readable` and `errors` (D5).
- [x] 2.4 `create_field`: for a stored report, two writes under `with store.locked():`, `fields.json` first (D2).
  - The catalogue entry gets `"enabled": scope.kind == "eudr"`; write that expression exactly (the mutant in 5.2 targets it).
  - Then `update_reports(with_field_flags(..., {"enabled": True, "required": False, "in_report": True}))`.
  - Cap and label checks stay on the catalogue.
- [x] 2.5 `update_field` and `set_field_enabled`:
  - flags go to the report (D2);
  - label and example go to the catalogue;
  - `_check_required_pair` reads the report's effective list;
  - the EUDR minimum check, written exactly as `if scope.kind == "eudr" and key in EUDR_MINIMUM and relaxes:` (D3), comes before any write.
- [x] 2.6 `reorder_fields`: `eudr` as today; a stored report through `with_field_order`, with the same missing, unknown and repeated 400s computed on the report's effective ids.
- [x] 2.7 `delete_field`: the catalogue tombstone, then `update_reports(without_field(...))` for every report, whichever report the route was called on. Keep the 400 for core and builtin fields. Update the module and route docstrings to the per-report routes.

## 3. Generated contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 3.1 From the repo root, run `pnpm contracts`. Done when `uv run python -m app.openapi --check` passes and `schema.d.ts` has `/admin/reports/{report_id}/fields` paths and no `/admin/fields`. Don't edit by hand.

## 4. Existing admin tests on the EUDR report

Files: apps/api/tests/modules/admin/test_fields.py

- [x] 4.1 Replace every `/admin/fields` path with `/admin/reports/eudr/fields` (a mechanical rename). Done when the file's tests that don't touch the three EUDR-minimum fields pass unchanged in meaning (**regression guards**: same assertions).
- [x] 4.2 Move the tests that relax `productionDate`, `production` or `cropType` in `fields.json` (`test_fields.py:479-571` and any other that disables, unrequires or excludes one of them) into `test_report_fields.py` (task 5.3), on a stored report. Replace them here with **fix tripwire** `test_eudr_minimum_is_refused` (scenario "The EUDR minimum can't be relaxed": three requests, each 400, `fields.json` bytes unchanged). Mutant: `--file app/modules/admin/fields.py --find 'if scope.kind == "eudr" and key in EUDR_MINIMUM and relaxes:' --replace 'if False:'`.
- [x] 4.3 Add **fix tripwire** `test_the_old_route_is_gone` (`GET /admin/fields` → 404).

## 5. Tests of another report

Files: apps/api/tests/modules/admin/test_report_fields.py

- [x] 5.1 Create the file with a fixture writing CO's `reports.json` with `organico` (core fields only). Cover:
  - "Another report's fields";
  - "Adding a field to a report";
  - "Each report keeps its own order";
  - "Flags of another report don't touch the catalogue" (`fields.json` bytes unchanged);
  - "A label edited from another report".
- [x] 5.2 `test_created_from_another_report` ("Created from another report"): `fields.json` gets the entry with `enabled: false`, `organico` lists it enabled and last, and `GET /fields` returns it disabled. Mutant: `--find '"enabled": scope.kind == "eudr"' --replace '"enabled": True'` (red: `GET /fields` returns it enabled).
- [x] 5.3 The moved relaxed-production tests (from 4.2), on `organico`:
  - "Make the crop type optional and keep it out of the report";
  - "Disable the production";
  - the four scenarios of "The production end date depends on the production date", on `organico`.
- [x] 5.4 `test_deleting_a_field_used_by_several_reports` ("Deleting a field used by several reports"): the tombstone in `fields.json`, `organico` no longer lists it. Mutant: `--file app/modules/layers/reports.py --find 'if item.get("id") != key]' --replace 'if item.get("id") != key or True]'` (red: `organico` still lists `lote`).
- [x] 5.5 `test_failed_second_write_after_a_creation` ("A failed second write after a creation"): monkeypatch `LayerStore.update_reports` to raise `OSError` → 500, `fields.json` has the field disabled, `GET /admin/reports/organico/fields` lists it with `enabled: false`. Also `test_unreadable_reports_file_is_409` and `test_unknown_report_is_404`. Done when `uv run pytest`, `ruff`, `black --check`, `mypy app` and `python -m app.openapi --check` pass in `apps/api`.
