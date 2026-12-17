Groups 1, 2 and 3 write disjoint files.

## 1. Excel reader: row 3 by position, real row numbers, row 3 warning

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/geoFileJoin.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 `parseExcelData` drops the object with `__rowNum__ === 2` instead of `.slice(1)`, and returns `rowNumbers` and `exampleRow` (design decision 1).
- [x] 1.2 `loadExcelFileFarmsData` returns `rowNumbers` and `notices`; replace `idx + 4` (`:642`), `index + 4` (`:983`, `:1091`) with the real row number.
- [x] 1.3 `geoFileJoin.ts` numbers Excel rows with the Excel's `rowNumbers` instead of `FIRST_DATA_ROW`.
- [x] 1.4 Locale keys `common:farmsUpload:exampleRowFarm`, `repeatedIdInExcel`, `repeatedIdInGeoFile` in `es` and `en` (decisions 2 and 3).

## 2. Listing: repeated IDs and the warning

Files: apps/web/src/utils/uploadSources.ts, apps/web/src/components/page/uploadData/useUploadSources.ts

- [x] 2.1 Excel sources keep `rowNumbers` and `notices` (method 1 and the joined Excel of method 3).
- [x] 2.2 Repeated-ID helper over listed rows, used by `rowMark` (tone `bad`) and `sourceErrors` (decision 3); update `collectUpload`'s comment.
- [x] 2.3 `addSources` shows each `notices` entry as a `"warning"` snackbar when a file is added (not on rereads).

## 3. Tests

Files: apps/web/src/utils/excel.test.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/components/page/uploadData/useUploadSources.test.tsx

- [x] 3.1 `excel.test.ts`: an Excel with row 3 empty and farms on rows 4–6 reads three farms, and an error on the farm of row 5 says «fila 5». **Fix tripwire** (red pre-change: two farms). Mutant: `--find '__rowNum__ === 2' --replace '__rowNum__ === -1'` with `.slice(1)` restored (adjust to the literal written) → red.
- [x] 3.2 `excel.test.ts`: a blank row between farms (rows 4 and 6) numbers the second farm's error «fila 6». **Fix tripwire.** Mutant: `--find 'rowNumbers[index]' --replace 'index + 4'` at the custom-cell message → red.
- [x] 3.3 `excel.test.ts`: row 3 with production date 10/02/2025 gives the `exampleRowFarm` notice and isn't read; the template's example row gives no notice. **Fix tripwire** (notice) + **regression guard** (example). Mutant: make the date check always true → red on the example case.
- [x] 3.4 `uploadSources.test.ts`: an Excel with QA-401 on rows 4 and 5 marks both rows with «El ID QA-401 se repite en el Excel (filas 4, 5)», `sourceErrors` includes it; after `withoutRow(source, 1)` neither mark nor error remains. **Fix tripwire.** Mutant: compute the repeated IDs over `readRows(source)` instead of the listed rows → red on the removal case.
- [x] 3.5 `uploadSources.test.ts`: a geo source (mocked `importGeoFile`) with features 1 and 3 sharing G-1 marks both with «… (elementos 1, 3)»; IDs that differ only as `normalizeFarmId` folds them count as repeated; rows without an ID are not marked. **Fix tripwire.**
- [x] 3.6 `useUploadSources.test.tsx`: dropping the row-3 Excel opens one `"warning"` snackbar with the notice. **Fix tripwire.**
- [x] 3.7 Existing tests that pin row numbers stay green (no blank rows → same numbers). **Regression guard.**

## 4. Close

- [x] 4.1 From `apps/web`: `pnpm exec vitest run src/utils src/components/page/uploadData src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
