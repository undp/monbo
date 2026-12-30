Groups 1–3 write disjoint files. Group 4 writes generated files only. Group 5 writes test files only. Run every API command from `apps/api`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Every test of this change is a **fix tripwire** unless marked otherwise: the module doesn't exist before, so it is red pre-change.

## 1. Reports model and parsing

Files: apps/api/app/models/reports.py, apps/api/app/modules/layers/reports.py

- [x] 1.1 Create `app/models/reports.py` with `UploadReport` (design D6): `id: str`, `builtin: bool`, `name: LocalizedText`, `description: LocalizedText`, `fields: list[UploadField]`, and `model_config = ConfigDict(json_schema_serialization_defaults_required=True)`. Import `LocalizedText` from `app/models/categories.py` and `UploadField` from `app/models/fields.py`.
- [x] 1.2 Create `app/modules/layers/reports.py`:
  - `REPORTS_FILENAME = "reports.json"`, `BUILTIN_REPORT_ID = "eudr"`, `REPORT_ID_PATTERN = CATEGORY_ID_PATTERN` (import it);
  - the strict stored models of design D2 (report, report field entry, tombstone, `eudr` texts), reusing `NAME_MAX_LENGTH` and `DESCRIPTION_MAX_LENGTH` from `layers/categories.py`;
  - the frozen dataclass `ReportsFile`: `readable`, `reports` (valid entries, file order, without `eudr`), `eudr_texts` (`None` or the stored name and description), `invalid_ids`, `deleted_ids`, `errors`.
  - Module docstring: D1 (`fields.json` is the catalogue and the EUDR layout) and D3.
- [x] 1.3 In the same file, `parse_reports(content: Any) -> ReportsFile`: per-entry validation modelled on `parse_categories` (`layers/categories.py:120-177`), including the two `eudr` rules of design D3 (a tombstone is an error and is ignored; an invalid entry is an error and the built-in texts stay). It checks shape only, not catalogue references.
- [x] 1.4 In the same file, `report_fields(entries: list[dict], catalogue: FieldsFile) -> list[dict] | str`: the effective list of design D5, or the reason the report is invalid (an unknown or repeated id). Write the tombstone rule exactly as `if entry_id in catalogue.deleted_keys: continue` (the mutant in 5.2 targets it). Core fields are built as `parse_fields` builds them. Reuse the end-date rule as `layers/fields.py:296-301` writes it.
- [x] 1.5 In the same file, `effective_reports(reports: ReportsFile, catalogue: FieldsFile) -> tuple[list[dict], list[str]]`:
  - returns the reports and the extra errors (a report rejected by `report_fields`, named);
  - EUDR first: `builtin: True`, `enabled: True`, stored texts or the built-in ones (D4). Build its dict with the literal key-value `"fields": catalogue.fields`;
  - every other valid report only when the catalogue is usable (D3). Write the condition exactly as `if not catalogue.errors:`.
  - The mutants in 5.2 and 5.3 target these two exact texts.

## 2. Store

Files: apps/api/app/modules/layers/store.py

- [x] 2.1 Add `LayerStore.reports_path` and `LayerStore.read_reports() -> ReportsFile`, modelled on `read_categories` (`store.py:293-341`):
  - `_reports_cache` keyed on `(st_mtime_ns, st_size)`;
  - each problem logged once per version (`Invalid reports at '%s': %s`);
  - an I/O error not cached and logged once while it persists;
  - a missing file is `ReportsFile()` (readable, empty);
  - errors carry no share path.
- [x] 2.2 Add `LayersRoot.country_reports(code: str) -> list[dict]`, mirroring `country_fields_file` (`store.py:1069-1074`):
  - a country not in `enabled_countries()`, and the flat layout, get `effective_reports(ReportsFile(), default_fields_file())[0]`;
  - otherwise `effective_reports(store.read_reports(), store.read_fields())[0]`;
  - the second element's errors are logged once per distinct message.

## 3. Public route

Files: apps/api/app/modules/maps/reports.py, apps/api/app/modules/maps/__init__.py, apps/api/app/modules/maps/fields.py

- [x] 3.1 Create `app/modules/maps/reports.py` with `GET ""` (`response_model=list[UploadReport]`, `country: Annotated[str, Query(pattern=COUNTRY_CODE_PATTERN)]`). It returns the enabled reports of `country_reports(country)`, each with `fields` through `to_public_field` (`maps/helpers.py:115`). Docstring per design D6.
- [x] 3.2 Register it in `app/modules/maps/__init__.py` with `prefix="/reports", tags=["Maps Module"]`, beside the fields router (`maps/__init__.py:17`).
- [x] 3.3 Update the docstring of `get_fields` (`maps/fields.py:17-26`): it returns the country's EUDR report's fields and is kept for tabs opened before report types (D7). No logic change.

## 4. Generated contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 From the repo root, run `pnpm contracts`. Done when `uv run python -m app.openapi --check` passes and `schema.d.ts` has `UploadReport` and the `/reports` path. Don't edit either file by hand.

## 5. Tests

Files: apps/api/tests/modules/layers/test_reports.py, apps/api/tests/test_openapi.py

- [x] 5.1 Create `tests/modules/layers/test_reports.py`, using the `country_root` fixture (`tests/conftest.py:106`) and a `write_reports` helper that bumps mtime like `write_fields` (`tests/modules/layers/test_fields.py:58-63`). One test per scenario of "Per-country reports file" and "Built-in EUDR report":
  - no file;
  - one invalid report;
  - unknown field;
  - deleted field;
  - unreadable file;
  - built-in texts;
  - stored texts win;
  - `eudr` tombstone.
- [x] 5.2 Same file, the scenarios of "Effective fields of a report":
  - a new report has only the fixed fields;
  - labels come from the catalogue;
  - a broken catalogue hides the other reports;
  - plus `test_end_date_follows_the_reports_start_date`.

  Mutants for the deleted-field test: `--file app/modules/layers/reports.py --find 'if entry_id in catalogue.deleted_keys: continue' --replace 'if False: continue'`. For the broken-catalogue test: `--find 'not catalogue.errors' --replace 'True'`.
- [x] 5.3 Same file, route tests of "Public reports route":
  - a disabled report is not listed;
  - malformed country is 422;
  - an unregistered country gets only EUDR;
  - **regression guard** `test_fields_route_is_the_eudr_report`: `GET /fields` equals the EUDR report's `fields`. Green before only in the sense that `/fields` is unchanged. Mutant: `--file app/modules/layers/reports.py --find '"fields": catalogue.fields' --replace '"fields": []'`.
- [x] 5.4 Same file: `test_reports_are_cached_until_the_file_changes` (two reads, one parse) and `test_io_error_is_not_cached` (an `OSError` on open, then a good read). Model them on the fields cache tests in `tests/modules/layers/test_fields.py`.
- [x] 5.5 `tests/test_openapi.py`: add `test_upload_reports_carry_discriminated_fields`, modelled on `test_upload_fields_are_discriminated_by_kind` (`tests/test_openapi.py:92`). It checks that `/reports` returns `UploadReport` items whose `fields` items have the `kind` discriminator. `test_response_fields_are_all_required` must stay green. Done when `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` and `uv run python -m app.openapi --check` pass in `apps/api`.
