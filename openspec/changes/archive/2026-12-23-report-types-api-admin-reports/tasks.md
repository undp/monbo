Groups 1–3 write disjoint files. Group 4 writes generated files only. Group 5 writes test files only. Run every API command from `apps/api`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Every new test is a **fix tripwire** (the routes don't exist before) unless marked otherwise.

## 1. Shared id helper

Files: apps/api/app/utils/slugs.py, apps/api/app/modules/admin/categories.py

- [x] 1.1 Create `app/utils/slugs.py` with `new_slug_id(name_es, taken, *, reserved, fallback, max_length)`: the body of `_slug` and `new_category_id` (`admin/categories.py:63-87`), moved unchanged (design D3).
- [x] 1.2 Make `new_category_id` in `admin/categories.py` call `new_slug_id(name_es, taken, reserved=RESERVED_CATEGORY_IDS, fallback=FALLBACK_CATEGORY_ID, max_length=CATEGORY_ID_MAX_LENGTH)` and drop the moved `_slug`. Done when the existing category id tests in `tests/modules/admin/test_categories.py` pass untouched (**regression guard**, see 5.4).

## 2. Store

Files: apps/api/app/modules/layers/store.py

- [x] 2.1 Add `ReportsUnreadable(Exception)` and `_read_reports_entries()`: the raw list, `[]` when the file is missing, `ReportsUnreadable` when it can't be read, isn't JSON or isn't a list. Model it on `_read_fields_entries` (`store.py:641-658`).
- [x] 2.2 Add `LayerStore.update_reports(mutate: Callable[[list], list]) -> ReportsFile` (design D6), modelled on `update_fields` (`store.py:602-639`):
  - under `self._lock`: read the raw entries, call `mutate`, parse;
  - raise `ValueError` if the entry it touched is rejected;
  - `_atomic_write`, refresh `_reports_cache` with the new `(mtime, size)`, return the parsed file;
  - every untouched entry is written back as stored.

## 3. Admin routes and models

Files: apps/api/app/modules/admin/models.py, apps/api/app/modules/admin/reports.py, apps/api/app/modules/admin/__init__.py

- [x] 3.1 In `admin/models.py`, add `AdminReport`, `AdminReports`, `ReportCreate`, `ReportUpdate`, `ReportRefusal` and `ReportRefusalResponse` (design D1). Response models set `json_schema_serialization_defaults_required=True`; input models extend `_Strict`.
- [x] 3.2 Create `admin/reports.py` with `GET ""` and `POST ""` (design D1, D2, D4).
  - Ids come from `new_slug_id(body.name.es, taken, reserved=frozenset({"eudr", "new"}), fallback="report", max_length=50)`.
  - `taken` is the valid ids, `invalid_ids` and `deleted_ids`.
  - Write the cap check exactly as `if len(live) >= REPORTS_MAX - 1:` with `REPORTS_MAX = 10` (the mutant in 5.2 targets it).
  - The name rule is a `_report_name_used(reports, body.name, except_id)` helper.
  - 409 on `ReportsUnreadable`.
- [x] 3.3 Same file: `PUT /{report_id}` (`ReportId = Annotated[str, Path(pattern=REPORT_ID_PATTERN)]`), with the `eudr` entry written at the start when absent and partial texts completed from the effective ones (D5). 404 for an unknown, deleted or rejected id.
- [x] 3.4 Same file: `PATCH /{report_id}` and `DELETE /{report_id}`. `eudr` is 400 on both, written exactly as `if report_id == BUILTIN_REPORT_ID:` before any read (the mutant in 5.3 targets the delete's). The delete writes the tombstone in place and returns `AdminReports`. Log lines per D7.
- [x] 3.5 Register the router in `admin/__init__.py` with `prefix="/admin/reports", tags=["Admin Module"]`, inside `module_router` (`admin/__init__.py:12-25`).

## 4. Generated contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 From the repo root, run `pnpm contracts`. Done when `uv run python -m app.openapi --check` passes and `schema.d.ts` has the `/admin/reports` paths and `AdminReports`. Don't edit by hand.

## 5. Tests

Files: apps/api/tests/modules/admin/test_reports.py, apps/api/tests/modules/layers/test_reports.py

- [x] 5.1 Create `tests/modules/admin/test_reports.py` with the `colombia`, `client` and `admin_headers` fixtures (`tests/modules/admin/conftest.py:35-49`). Cover "List reports for administration" (both scenarios) and "Create a report":
  - created unpublished with the fixed fields;
  - a deleted id stays reserved;
  - a name already used.
- [x] 5.2 Same file, `test_the_cap_counts_unpublished_reports` ("The cap"): 400 `reports_cap`, `params.max` 10, file bytes unchanged. Mutant: `--file app/modules/admin/reports.py --find 'if len(live) >= REPORTS_MAX - 1:' --replace 'if len(live) >= REPORTS_MAX:'` (red: the 10th stored report is accepted).
- [x] 5.3 Same file:
  - "Edit a report's texts": renaming EUDR, another country's report → 404;
  - "Publish or unpublish a report": publishing; EUDR stays published;
  - "Delete a report": the tombstone in place and `fields.json` bytes unchanged; EUDR can't be deleted. Mutant: `--find 'if report_id == BUILTIN_REPORT_ID:' --replace 'if False:'` on the delete (red: EUDR's stored entry becomes a tombstone or 404).
- [x] 5.4 Same file, "Rules shared by the report admin routes": a rejected entry survives a write; unreadable file → 409 with bytes unchanged; an empty name → 422; `test_every_route_needs_a_session` (401 without a token, as `tests/modules/admin/test_categories.py` checks). Also run `tests/modules/admin/test_categories.py` unchanged (**regression guard** for 1.2; mutant: `--file app/utils/slugs.py --find 'number += 1' --replace 'number += 2'`, red on the category `_2` id test).
- [x] 5.5 `tests/modules/layers/test_reports.py`: `test_update_reports_keeps_tombstones_and_unknown_keys` and `test_update_reports_refreshes_the_cache_in_the_same_tick` (**fix tripwires**). Done when `uv run pytest`, `ruff`, `black --check`, `mypy app` and `python -m app.openapi --check` pass in `apps/api`.
