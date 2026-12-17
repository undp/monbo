## Context

PR #211 (EUDR-3, #195) inserted column D, the optional production end date, in the four
upload templates `apps/web/public/files/m1-upload-file-template{,-geo}-{es,en}.xlsx`
with a throwaway openpyxl script (archived design
`openspec/changes/archive/2026-11-30-read-production-date-uploads/design.md:43-48`).
It styled D1-D3 like C1-C3 but left the data rows with another style.

Inspected in this run with openpyxl 3.1.5 and the raw `xl/styles.xml` of each file
(identical in all four):

- C4:C940 use cell style (`cellXfs` index) 14: `numFmtId="49"` (text), `fontId="1"`,
  `borderId="1"` (thin on four sides).
- D4:D940 use style 15: `numFmtId="49"`, `fontId="0"`, `borderId="0"`. That is the
  missing border of the screenshot, and also a different font.
- Rows 1-3 already match: D1/C1 share style 2 (dark fill, borders), D2/C2 style 5,
  D3/C3 style 13. Style 15 is used only by D4:D940.
- No merged cells, data validations or conditional formats.

The header is matched by exact, lowercased line in `getHeaderKey`
(`apps/web/src/utils/excel.ts:607-612`) against `headerKeywordsMappings`
(`excel.ts:582`: `["fecha producción fin", "production end date"]`). The regression
pipeline keeps a copy (`apps/api/tests/regression/pipeline.py:62`), and
`test_excel_is_still_a_valid_upload_file` (`apps/api/tests/regression/test_regression.py:60-66`)
requires rows 1-2 of `regression_farms.xlsx` to equal the Spanish template's, whose D2
is "Fecha producción fin" today. None of the ten regression farms has an end date
(D4:D13 empty), so `pipeline.py`'s end-date entry is not exercised by any test.

The column exists only on `feat/eudr-report`: `origin/dev`'s `excel.ts` has no
"producción fin".

## Goals / Non-Goals

**Goals:**

- Spanish header "Fecha fin producción" in the four templates and everywhere the code
  or a user-facing text names that header.
- Column D's cells styled exactly like column C's in every row of the four templates.
- Tests that pin both, and a guard that keeps the regression pipeline's header list in
  step with the template.

**Non-Goals:**

- The English header (stays "Production end date").
- The manual form's labels (`manualFarm.json` `productionDateEnd`: "Fecha producción
  (fin, solo si es un rango)"), which pair with "Fecha producción (inicio)" and don't
  name the template column.
- The geo attribute names (`productionDateEnd`, `FECHA_FIN`), the API field and its
  error texts ("production end date", "fecha de fin de producción").
- The example files under `public/files/examples/`, which have no end-date column.
- `docs/architecture.md:189`, which names the old header: the `documenter` updates it.

## Decisions

1. **Restyle with openpyxl, copying C's style to D.** Same tool and run mode as PR #211
   (`uv run --project apps/api python -I <scratch script>`, openpyxl 3.1.5 is an API
   dependency; the script lives in the session scratchpad, never in the repo). For each
   template, for every row from 1 to `max_row`, `D._style = copy(C._style)`; then set D2
   to the new header in the two Spanish files. Copying the whole style (rather than only
   the border) also fixes the font and keeps the `@` format that
   `excelTemplates.test.ts:116-131` checks.
   - Rejected: patching `borderId`/`fontId` of style 15 in `styles.xml` and re-zipping.
     Fewer bytes change, but it is a hand-made zip that no other change in this repo
     has used, and the files are already openpyxl output (`pivotButton="0"
     quotePrefix="0"` on every `xf`), so a round-trip changes nothing else.
   - Rejected: SheetJS write, whose community build drops cell styles (archived design,
     decision 5).
2. **No alias for the old header.** `headerKeywordsMappings.productionDateEnd` becomes
   `["fecha fin producción", "production end date"]`. The old name never left
   `feat/eudr-report`, so no user has a file with it; an alias would be dead weight in
   two lists. (Open to the user at gate 1.)
3. **`regression_farms.xlsx`**: set D2 of sheet "Plantilla" to "Fecha fin producción"
   with openpyxl, the library `tests/regression/generate.py:136,174` already writes it
   with. Nothing else changes, so `expected_results.json` and the web fixture don't
   change and no regeneration is needed.
4. **Tests.**
   - Web, `excelTemplates.test.ts`: the existing header assertion
     (`excelTemplates.test.ts:103-114`) expects "Fecha fin producción" for `es`. A new
     test, for both locales and both templates (the same `it.each` shape as
     `excelTemplates.test.ts:116-131`), loads the file with ExcelJS (already a web
     dependency, `excel.ts:2`) and checks that in every row from 1 to the sheet's last
     row, D's `border`, `font`, `fill`, `numFmt` and `alignment` equal C's. SheetJS
     community does not read borders, hence ExcelJS.
   - API, `test_regression.py`: a guard that every non-empty header of the Spanish
     template's row 2 matches a `HEADER_KEYWORDS` entry by the same rule as
     `read_farm_rows` (`pipeline.py:90-95`). It is the test the end-date entry lacks.
   - The web header list is already guarded: `resultsExport.test.ts:268` maps the
     template's row 2 through `getHeaderKey` and expects `TEMPLATE_COLUMNS`.
5. **Texts.** `locales/es/common.json` `geoFile.help.fields.productionDateEnd` (`:136`)
   names the template header: "Fecha fin producción (solo para un rango)". English
   stays. `CHANGELOG.md:13` names the column: "Fecha fin producción".

Data shape, API contract and cross-stack wiring: N/A. The JSON field
`productionDateEnd` doesn't change, only a header text read in the browser.

Signal tracing: N/A, the change introduces no signal.

## Hazards

- **The four templates**: an openpyxl round-trip may drop what openpyxl doesn't model.
  The files are openpyxl output already (PR #211) and have no merged cells, validations
  or conditional formats (inspected in this run); the task checks values and styles of
  rows 1-3 after the edit.
- **`apps/web/src/utils/excel.ts`**: a header is matched by exact line
  (`excel.ts:610-611`), so a typo (accent, word order) silently drops the column and the
  farm gets a single date. Guarded by the template tests that read a filled row.
- **`apps/api/tests/regression/pipeline.py`**: its copy of the header list can drift
  from the frontend's without any test failing, because no regression farm has an end
  date. Mitigated by the new guard (decision 4).
- **`apps/api/tests/regression/regression_farms.xlsx`**: rows 1-2 must equal the Spanish
  template's (`test_regression.py:60-66`); renaming only one of the two fails that test.
- **`apps/web/src/utils/excelTemplates.test.ts`**: asserts the old header today (`:108`).
- **`apps/api/tests/regression/test_regression.py`**: the template is found from the
  repository root and the test is skipped when `apps/web` is absent (`:35-41`); the new
  guard reuses `TEMPLATE_PATH` and the same `skipif`.
- **`apps/web/src/locales/es/common.json`**: translation parity
  (`src/locales/locales.test.ts`) only checks keys; no hazard for a changed value.
- **`CHANGELOG.md`**: no known hazard.

## Risks / Trade-offs

- [Anyone holding a template with the old header, built from a `feat/eudr-report` checkout
  ] → its end dates would be ignored (single date, no error). Accepted: the branch
  never merged into `dev`, the only branch that deploys besides `main`; an alias is one line if the user wants it.
- [The openpyxl round-trip reorders or renumbers styles] → harmless for Excel; the new
  test compares styles semantically, not by index.
