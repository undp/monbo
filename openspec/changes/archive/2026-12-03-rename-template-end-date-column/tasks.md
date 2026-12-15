## 1. Templates and regression Excel

Files: apps/web/public/files/m1-upload-file-template-es.xlsx, apps/web/public/files/m1-upload-file-template-en.xlsx, apps/web/public/files/m1-upload-file-template-geo-es.xlsx, apps/web/public/files/m1-upload-file-template-geo-en.xlsx, apps/api/tests/regression/regression_farms.xlsx

- [x] 1.1 Before editing anything, write the tests of group 3 and run them against the unchanged templates: 3.1 and 3.2 must be red (old header, D4 without borders). Keep the output for the commit report.
- [x] 1.2 Edit the four templates with a throwaway openpyxl script in the session scratchpad (never in the repo), run with `uv run --project apps/api python -I <script> <files>` (design decision 1): for every row from 1 to `max_row`, `D._style = copy(C._style)`; in the two `-es` files, D2 = `Fecha fin producción`. The `-en` files keep `Production end date`.
- [x] 1.3 Check with openpyxl afterwards, for each of the four files: D2 is the expected header; D1 is empty; C3/D3 keep their example texts; D4 and D940 have thin borders on four sides and number format `@`; the other headers of row 2 are unchanged.
- [x] 1.4 `regression_farms.xlsx`, sheet "Plantilla": D2 = `Fecha fin producción` with openpyxl (decision 3). The other sheets and cells stay as they are. No regeneration.

## 2. Header readers and texts

Files: apps/web/src/utils/excel.ts, apps/api/tests/regression/pipeline.py, apps/web/src/locales/es/common.json, CHANGELOG.md

Disjoint from group 1.

- [x] 2.1 `excel.ts:582`: `productionDateEnd: ["fecha fin producción", "production end date"]`. No alias for the old name (decision 2).
- [x] 2.2 `pipeline.py:62`: `"productionDateEnd": ("fecha fin producción", "production end date")`.
- [x] 2.3 `locales/es/common.json` `geoFile.help.fields.productionDateEnd`: `Fecha fin producción (solo para un rango)`. English unchanged.
- [x] 2.4 `CHANGELOG.md:13`: the column is "Fecha fin producción".

## 3. Tests

Files: apps/web/src/utils/excelTemplates.test.ts, apps/api/tests/regression/test_regression.py

- [x] 3.1 `excelTemplates.test.ts:107-109`: expect `Fecha fin producción` for `es` (`Production end date` for `en`). **Fix tripwire**: red pre-change (task 1.1). Mutant on the post-change tree, red: `--file apps/web/src/utils/excel.ts --find '"fecha fin producción"' --replace '"fecha producción fin"' --test src/utils/excelTemplates.test.ts` (the filled Spanish row loses its end date).
- [x] 3.2 New test in `excelTemplates.test.ts`, inside `describe.each(LOCALES)`, `it.each` over the farm template and the geo template (same shape as `:116-131`): load the file with ExcelJS and, for every row from 1 to the sheet's last row, expect D's `border`, `font`, `fill`, `numFmt` and `alignment` to equal C's (assert per row with the address as message, e.g. `expect(d, \`D${row}\`)`). Also expect D4's border to have `left`, `right`, `top` and `bottom` set, so the test can't pass by both columns losing their borders. **Fix tripwire**: red pre-change (task 1.1). Its mutant is a binary file, which `falsify.mjs` can't edit: after the fix, put back the old Spanish geo template with `git show HEAD:apps/web/public/files/m1-upload-file-template-geo-es.xlsx > apps/web/public/files/m1-upload-file-template-geo-es.xlsx` (HEAD = before this change's commit), run the test (red for `es` geo only), then `git checkout -- <that file>` and confirm green.
- [x] 3.3 New test in `test_regression.py`, next to `test_excel_is_still_a_valid_upload_file` and with the same `skipif`: every non-empty cell of the Spanish template's row 2 matches a `HEADER_KEYWORDS` entry by `read_farm_rows`'s rule (lowercased, stripped lines, `any(keyword in parts ...)`, `pipeline.py:90-95`); the failure message names the unmatched header. **Regression guard** (green pre-change). Mutant on the post-change tree, red: `--file apps/api/tests/regression/pipeline.py --find '"fecha fin producción"' --replace '"fecha producción fin"' --test tests/regression/test_regression.py`.
- [x] 3.4 Run `pnpm exec vitest run src/utils/excelTemplates.test.ts src/utils/resultsExport.test.ts src/locales/locales.test.ts` (apps/web) and `uv run pytest tests/regression` (apps/api): green.
