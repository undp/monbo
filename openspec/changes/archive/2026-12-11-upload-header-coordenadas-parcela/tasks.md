Groups 1 and 2 write disjoint files; group 3 writes only fixtures; group 4 writes only tests.

## 1. Reader names: "coordenadas parcela" first, "coordenadas finca" kept as a legacy name

Files: apps/web/src/utils/templateHeaders.ts, apps/web/src/test/fixtures/readerHeaderNames.json, apps/api/app/modules/admin/fields.py, apps/api/tests/regression/pipeline.py

- [x] 1.1 In `templateHeaders.ts`, set `farmCoordinates: ["coordenadas parcela", "land coordinates", "coordenadas finca"]` and change the comment over the map to say entries are `[es-header, en-header, ...legacy names still recognized]`. Done: `headerMatcher` needs no change (it already claims every name).
- [x] 1.2 In `fields.py`, set `READER_HEADER_NAMES["farmCoordinates"]` to the same three names in the same order, type the dict `dict[str, tuple[str, ...]]`, and update its comment (`column -> (es, en, *legacy)`). Done: `uv run mypy app` is clean.
- [x] 1.3 In `readerHeaderNames.json`, set `farmCoordinates` to the same three names in the same order.
- [x] 1.4 In `tests/regression/pipeline.py`, set `HEADER_KEYWORDS["farmCoordinates"]` to the same three names and update its comment the same way. Do **not** regenerate the regression suite (no `generate`, no change to `expected_results.json` or `regressionResults.json`).

## 2. Template text

Files: apps/web/src/locales/es/common.json

- [x] 2.1 Set `uploadTemplate.columns.farmCoordinates` to "Coordenadas parcela". Touch no other key of this file in this change (the rest of "finca" goes in `parcela-in-spanish-ui-text`).

## 3. Fixtures: the template and the examples generated from it

Files: apps/web/src/test/fixtures/upload-templates/m1-upload-file-template-es.xlsx, apps/web/src/test/fixtures/upload-examples/es/ejemplo-fincas-con-coordenadas.xlsx, apps/api/tests/regression/regression_farms.xlsx

**Do not run `generate-upload-examples.py`.** It is out of date on `dev`: it places the coordinates at columns G to I (`FIRST_COORDINATE_COLUMN = 7`, `:60-62`), while the template has them at H to J since "Fecha fin producción" was added, so a run rewrites unrelated `en/` and geo-template fixtures. Fixing it is out of this batch's scope (see design, decision 4).

- [x] 3.1 Change cell `J2` ("Coordenadas finca") of `m1-upload-file-template-es.xlsx` to "Coordenadas parcela" with openpyxl, from `apps/api`'s environment, keeping every other cell and style. Done: rows 1 to 3 differ from `git show HEAD:<file>` only in that cell. (A copy already edited this way may be at `/private/tmp/claude-501/-Users-tuti-Desktop-monbo/042919a6-c250-49ec-9567-893167852fb6/scratchpad/new-es.xlsx`; verify it before using it.)
- [x] 3.2 In `upload-examples/es/ejemplo-fincas-con-coordenadas.xlsx`, change the row 2 cell "Coordenadas finca" (today `I2`) to "Coordenadas parcela" the same way. Done: its values differ from HEAD's only in that cell, and no other fixture changed (`git status`). `ejemplo-datos-produccion-por-id.xlsx` has no coordinates column and stays.
- [x] 3.3 In `apps/api/tests/regression/regression_farms.xlsx`, sheet "Plantilla", change `J2` ("Coordenadas finca") to "Coordenadas parcela" the same way, so `test_regression.py::test_excel_is_still_a_valid_upload_file` (rows 1 and 2 equal the Spanish template's) stays as it is. Done: only that cell differs from HEAD in any sheet; the "Casos" and "Resultados esperados" sheets are untouched.

## 4. Tests

Files: apps/web/src/utils/templateHeaders.test.ts, apps/web/src/utils/excel.test.ts, apps/web/src/utils/uploadFieldsReader.test.ts, apps/web/src/utils/countryFiles.test.ts, apps/api/tests/modules/admin/test_fields.py

- [x] 4.1 **Fix tripwire** (`templateHeaders.test.ts`): `getHeaderKey("Coordenadas parcela")` and `getHeaderKey("COORDENADAS  PARCELA ")` return `"farmCoordinates"`. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/utils/templateHeaders.ts --find '"coordenadas parcela", "land' --replace '"coordenadas parcelas", "land'`
- [x] 4.2 **Regression guard** (`templateHeaders.test.ts`): `getHeaderKey("Coordenadas finca")` returns `"farmCoordinates"`.
  Mutant: `--file apps/web/src/utils/templateHeaders.ts --find ', "coordenadas finca"]' --replace ']'`
- [x] 4.3 **Regression guard** (`excel.test.ts`): keep the existing suites whose headers say "Coordenadas finca" (`:171`, `:228`) as they are, and add one `it` that loads the same file with "Coordenadas parcela" instead and gets the same `data` and no errors. Done: both header spellings read the same farm.
  Mutant (for the new `it`): `--file apps/web/src/utils/templateHeaders.ts --find '"coordenadas parcela", "land' --replace '"coordenadas parcelas", "land'`
- [x] 4.4 **Fix tripwire** (`excel.test.ts`): in Spanish, a method 1 row with an empty coordinates cell gets an error that contains "coordenadas parcela" and not "coordenadas finca" (the `mandatoryDataMissing` message built at `excel.ts:651`). If an empty coordinates cell does not produce that message, stop and report `PLAN CONFLICT:` with what it produces.
  Mutant: `--file apps/web/src/utils/templateHeaders.ts --find '["coordenadas parcela", "land coordinates", "coordenadas finca"]' --replace '["coordenadas finca", "land coordinates", "coordenadas parcela"]'`
- [x] 4.5 Update the assertions that read the generated template's Spanish header: `uploadFieldsReader.test.ts:29` and `countryFiles.test.ts:95, 365-392` ("Coordenadas finca" → "Coordenadas parcela"). Leave `excelTemplates.test.ts:261` as it is: it is an old template and now also guards the legacy name.
- [x] 4.6 **Fix tripwire** (`uploadTemplate.test.ts` already exists): with 2.1 and 3.1 done, "has the static … template's rows 1 to 3" passes for `es`. Confirm it is red with 2.1 reverted.
  Mutant: `--file apps/web/src/locales/es/common.json --find '"farmCoordinates": "Coordenadas parcela"' --replace '"farmCoordinates": "Coordenadas finca"'`
- [x] 4.7 **Regression guard** (`test_fields.py`, in `TestReaderHeaderLabels`): creating a field labelled "Coordenadas  Finca" returns 400 `label_fixed_header` with params `{"field": "coordinates", "name": "coordenadas finca"}`; relabelling a custom field "coordenadas parcela" returns 400 naming `"coordenadas parcela"`.
  Mutant: `--file apps/api/app/modules/admin/fields.py --find ', "coordenadas finca")' --replace ')'` (also turns `test_the_list_equals_the_web_readers` red, which is expected).
- [x] 4.8 Run `pnpm exec vitest run` on the touched web test files, and from `apps/api` run `uv run pytest tests/modules/admin/test_fields.py tests/modules/farms/test_upload_examples.py tests/regression`. Done: all green, and the regression suite's results are unchanged: under `tests/regression/` only `pipeline.py` and `regression_farms.xlsx` (task 3.3) changed, and `test_excel_is_still_a_valid_upload_file` is not edited.

## Must not

- Regenerate `regression/expected_results.json`, the numeric baseline or `regressionResults.json`.
- Change the English header or any other column's names.
- Rename any example file (that is `rename-spanish-example-files`).
