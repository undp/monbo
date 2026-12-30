Groups 1–3 write disjoint files. Group 4 writes generated files only. Group 5 writes the web's translation of the new code. Group 6 writes test files only. Run API commands from `apps/api` and web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. The EUDR minimum on read

Files: apps/api/app/modules/layers/fields.py

- [x] 1.1 In `_builtin_field` (`layers/fields.py:180-189`), force `enabled`, `required` and `in_report` to `True` for an id in `EUDR_MINIMUM`. Write it exactly as in design D1 (`forced = entry.id in EUDR_MINIMUM`). Place `EUDR_MINIMUM` so there is no import cycle (D1). Update the module docstring: `fields.json` is the catalogue and the EUDR report, and the three fields are the EUDR minimum. Done when `DEFAULT_FIELDS` is unchanged (the fixture test stays green).

## 2. Store

Files: apps/api/app/modules/layers/store.py

- [x] 2.1 Add `LayersRoot.country_report(code: str, report_id: str) -> tuple[list[dict], frozenset[str]] | None` (design D2):
  - `eudr` → `(file.fields, file.deleted_keys)` of `country_fields_file(code)`, exactly as today;
  - another id → the published, valid report of `country_reports(code)` with the catalogue's `deleted_keys`, or `None`.

## 3. Parse route

Files: apps/api/app/models/farms.py, apps/api/app/modules/farms/router.py, apps/api/app/modules/farms/validations.py

- [x] 3.1 Add `"unknown_report"` to `ParseRefusalCode` (`models/farms.py:165-191`).
- [x] 3.2 In `farms/router.py`, add `report: str = Query(BUILTIN_REPORT_ID, pattern=REPORT_ID_PATTERN, description="The report type the farms are uploaded for (`GET /reports`); `eudr` by default")` and pass it to `parse_farms_validation`. Update the docstring (the new refusal).
- [x] 3.3 In `farms/validations.py`, give `parse_farms_validation` a `report: str = BUILTIN_REPORT_ID` parameter. Read `country_report(country_key, report)` once per country, in the place of `country_fields_file` (`validations.py:371-379`). Write the refusal exactly as `if reported is None:` followed by `raise refuse("unknown_report", ...)` with `farmId`, `report` and `country` (the mutant in 6.2 targets it). Pass the report's fields and deleted keys to `validate_farm_fields`. Update the docstring.

## 4. Generated contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 From the repo root, run `pnpm contracts`. Done when `python -m app.openapi --check` passes and `schema.d.ts` has `report` on `/farms/parse` and `"unknown_report"` in the refusal codes.

## 5. Web translation of the new code

Files: apps/web/src/utils/parseRefusalMessage.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 5.1 Add `unknown_report: true` to `PARSE_REFUSAL_CODES` and the two `parseRefusals.unknown_report` texts of design D3. Done when `pnpm exec tsc --noEmit`, `pnpm exec vitest run src/utils/parseRefusalMessage.test.ts src/locales/locales.test.ts` pass. The existing per-code test covers the new code (**regression guard** of the mechanism; its mutant is deleting the es key, which fails `locales.test.ts`).

## 6. API tests

Files: apps/api/tests/modules/farms/test_parse_report.py, apps/api/tests/modules/farms/test_parse_fields.py, apps/api/tests/modules/farms/test_production_period.py, apps/api/tests/modules/layers/test_fields.py

- [x] 6.1 `tests/modules/layers/test_fields.py`:
  - replace `test_production_fields_take_flags` (`:233-251`) with **fix tripwire** `test_stored_flags_cant_relax_the_eudr_minimum` (scenario "Stored flags can't relax the EUDR minimum": effective flags true, the file valid, the entries unchanged). Mutant: `--file app/modules/layers/fields.py --find 'forced = entry.id in EUDR_MINIMUM' --replace 'forced = False'`;
  - replace `test_end_date_follows_a_disabled_start_date` (`:263-275`) with a version that asserts the end date keeps its stored flags while `fields.json` disables `productionDate` (it can't be disabled in EUDR). The per-report rule is tested in `test_reports.py` (change 1).
- [x] 6.2 Create `tests/modules/farms/test_parse_report.py`, one test per scenario of "Uploads are validated against the chosen report":
  - without a report (**regression guard**: the same `FarmData` as a request today);
  - a report without production data;
  - the same farm under EUDR;
  - a field out of the chosen report is dropped;
  - malformed report id (422);
  - plus `test_unpublished_report_is_refused` (scenario "A report the country doesn't publish": 400 `unknown_report` with `farmId`, `report`, `country`). Mutant: `--file app/modules/farms/validations.py --find 'if reported is None:' --replace 'if False:'` (red: 500 or a 200 against the wrong fields).
- [x] 6.3 `tests/modules/farms/test_parse_fields.py`: move every test that relaxes `productionDate`, `production` or `cropType` through `fields.json` (`:136-138` and `:192-248`) onto a published report written to CO's `reports.json`, sent with `?report=`. Their assertions don't change. Keep the `region`, `association` and custom-field tests on `fields.json`.
- [x] 6.4 `tests/modules/farms/test_production_period.py`: do the same for `:107` ("No production date in an optional field"). Done when `uv run pytest`, `ruff`, `black --check`, `mypy app` and `python -m app.openapi --check` pass in `apps/api`, and `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.
