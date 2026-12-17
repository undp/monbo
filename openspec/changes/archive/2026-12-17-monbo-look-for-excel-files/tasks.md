Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
A fix tripwire must be seen failing on the tree before the change it covers.

The tests read the styles with `ExcelJS`: the `xlsx` package doesn't read them all.

## 1. The look and the template

Files: apps/web/src/utils/excelLook.ts, apps/web/src/utils/excelLook.test.ts, apps/web/src/utils/uploadTemplate.ts, apps/web/src/utils/uploadTemplate.test.ts

- [x] 1.1 In `excelLook.test.ts`, test `argb`, and that each text color of the look has at least 4.5:1 contrast against its fill. Fix tripwire. Mutant: `--file apps/web/src/utils/excelLook.ts --find "MONBO_COLORS.muted" --replace "MONBO_COLORS.fieldLine"`.
- [x] 1.2 Write `excelLook.ts` (D1).
- [x] 1.3 In `uploadTemplate.test.ts`, for both languages and both variants: "OBLIGATORIO" is white on blue; the cell over an optional column is empty on the tint; a country's required custom field is blue and an optional one isn't; rows 2 and 3 have their fills and fonts; every column, the end date included, has the border on rows 1, 4 and 940. Fix tripwire. Mutant: `--file apps/web/src/utils/uploadTemplate.ts --find "column.mandatory)" --replace "true)"` on the `styleSheetCell` call.
- [x] 1.4 Use the look in `buildUploadTemplate` (D2). The existing tests on values and the text format stay green and unedited.

## 2. The downloads

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/resultsExport.test.ts

- [x] 2.1 In `resultsExport.test.ts`, write both downloads with `generateExcel` and read them back: rows 1 to 3 have the template's fills and fonts; the validation result, inconsistency, overlap percentage, layer and justification columns have the tint in row 1; each farm's row has the border, up to the last farm and not below; the overlap percentage is still merged. Fix tripwire. Mutant: `--file apps/web/src/utils/excel.ts --find "styleSheetCell(cell, idx + 1, mandatory)" --replace "styleSheetCell(cell, idx + 1, true)"`.
- [x] 2.2 Use the look in `generateExcel` (D3) and update its comment.
- [x] 2.3 The tests that upload a download again stay green and unedited. Regression guard. Mutant: `--file apps/web/src/utils/excel.ts --find "worksheet.addRow(row)" --replace "worksheet.addRow(row.map(String))"`.
- [x] 2.4 Measure `generateExcel` with 5,000 farms and 4 layers before and after, and write the time and the file size in the pull request. Not an automated test: a time limit would be flaky in CI.

## 3. Checks

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` exit 0.
- [ ] 3.2 By hand, since no test sees a spreadsheet drawn: open a country's template, an example and both downloads in Excel or Numbers. Nothing in rows 1 to 3 is cut, and a filled template uploads without errors.
