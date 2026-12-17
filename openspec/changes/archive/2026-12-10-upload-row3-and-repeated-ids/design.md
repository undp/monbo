## Context

`parseExcelData` (`apps/web/src/utils/excel.ts:762-786`) reads the headers from rows 1–3 and the data with `removeFirstNRow(worksheet, 1)` (`:337-345`) plus `sheetToJson(dataSheet).slice(1)` (`:783`). `sheetToJson` skips blank rows (`blankrows: false`, `:314`), so `.slice(1)` drops the first non-blank row after the header, which is row 3 only when row 3 isn't empty. Every message then numbers rows as `index + 4`: `:642` (core checks), `:983` (custom and builtin cells), `:1091` (required builtin fields), and the option 3 join does the same with `FIRST_DATA_ROW = 4` (`apps/web/src/utils/geoFileJoin.ts:20,103,111,130`). SheetJS gives each object a non-enumerable `__rowNum__`, the 0-based row in the sheet, blank rows above it counted (checked: a farm on Excel row 4 has `__rowNum__` 3).

Repeated IDs: `collectUpload` (`apps/web/src/utils/uploadSources.ts:590-630`) checks only IDs across sources; its comment says `/farms/parse` checks the rest. The option 3 join checks both sides (`geoFileJoin.ts:30-36,91-113`, keys `common:geoFileJoinErrors:duplicateGeoId` / `duplicateExcelId`). Row marks come from `rowMark` (`uploadSources.ts:353-368`) and a file's errors from `sourceErrors` (`:445-464`), both over the rows still listed (`removedRows`, `withoutRow` at `:375-386`). Files are read in `useUploadSources.addSources` (`apps/web/src/components/page/uploadData/useUploadSources.ts:87-110`), which notifies a file's errors with `notifyUploadErrors`; the snackbar supports `"warning"` (`context/SnackbarContext.tsx:16`).

## Goals / Non-Goals

**Goals:** no farm lost because of row 3; correct row numbers; a warning when a farm sits on row 3; repeated IDs inside one file marked on their rows, recomputed as rows are removed.

**Non-Goals:** the option 3 join's own checks; cross-source IDs; the API's check.

## Decisions

1. **Row 3 by position.** `parseExcelData` keeps `blankrows: false` and, instead of `.slice(1)`, drops the object whose `__rowNum__` is 2 (row 3) and returns `rowNumbers` (each kept row's `__rowNum__ + 1`) and `exampleRow` (row 3's object, or null). `loadExcelFileFarmsData` returns `rowNumbers` alongside `data`; every `index + 4` in `excel.ts` becomes `rowNumbers[index]`, and `geoFileJoin.ts` takes the Excel's `rowNumbers` instead of `FIRST_DATA_ROW`.
   - *Rejected — `blankrows: true`:* every blank row would become an empty farm to filter later, and trailing formatted rows are common in templates (formatted down to row 940).
2. **Row 3 warning.** `loadExcelFileFarmsData` returns `notices: string[]`, with `common:farmsUpload:exampleRowFarm` when `exampleRow`'s production date cell is a date cell or a text the production date parser accepts. The template's example («dd/mm/aaaa\n25/11/2024») never parses. The Excel source keeps `notices` (method 1 and the Excel joined in method 3), and `addSources` shows each as a `"warning"` snackbar when the file is read. Not part of `sourceErrors`, so it doesn't block.
   - es: «La fila 3 es la del ejemplo y no se lee. Si es una finca, muévela a la fila 4 o más abajo.» / en: «Row 3 is the example row and isn't read. If it's a farm, move it to row 4 or below.»
3. **Repeated IDs over listed rows.** A helper in `uploadSources.ts` computes, for an `excel` source or a `geo` source without `excel`, the repeated IDs among `sourceListedRows(source)` (IDs compared with `normalizeFarmId`, rows without an ID ignored) and returns a message per listed index. `rowMark` adds it to the row's messages with tone `bad`; `sourceErrors` adds one message per repeated ID, so the file can't be uploaded and its notice shows it. Because both read the listed rows, removing a row recomputes the marks. Excel rows are named by `rowNumbers`; geo features by their 1-based position in the file (the same position the geo messages already use).
   - New keys: `common:farmsUpload:repeatedIdInExcel` = «El ID {{id}} se repite en el Excel (filas {{rows}})» / «The ID {{id}} is repeated in the Excel (rows {{rows}})»; `common:farmsUpload:repeatedIdInGeoFile` = «El ID {{id}} se repite en el archivo geográfico (elementos {{features}})» / «The ID {{id}} is repeated in the geo file (features {{features}})».
   - *Rejected — marking at read time in `rowProblems`:* the marks would stay after the user removes the duplicate, blocking the file for good.
4. `collectUpload`'s comment is updated: repeated IDs inside a file are now caught in the list; `/farms/parse` keeps its check as a backstop.

Data shape, API contract, cross-stack wiring: N/A — web-only reading and listing.

Signal tracing: N/A — no signal between stages.

## Hazards (Step 2b)

- `apps/web/src/utils/excel.ts` — row numbers appear in many messages pinned by tests (`excel.test.ts`, `uploadSources.test.ts`, `uploadExamples.test.ts`); with no blank rows they must stay the same (`rowNumbers[index] === index + 4`). Evidence: #256, #263.
- `apps/web/src/utils/geoFileJoin.ts` — its messages also number Excel rows; it must use the real numbers. Evidence: #258.
- `apps/web/src/utils/uploadSources.ts` — `sourceErrors` drives both the file notice and the upload gate; adding the repeated-ID errors must not change `isMissingData` (a geo file whose only problems are missing data). Evidence: #258 (`sourceProblem`, `:511-536`).
- `apps/web/src/components/page/uploadData/useUploadSources.ts` — a reread on a country change goes through `rereadSources`; the warning must show only when a file is added, not on every reread.
- `apps/web/src/locales/{es,en}/common.json` — parity test.

## Risks / Trade-offs

- [A row 3 with a real farm but a typed invalid date gets no warning] → The farm still isn't lost silently in the common case (a valid date); an invalid one would also fail validation on any other row.
