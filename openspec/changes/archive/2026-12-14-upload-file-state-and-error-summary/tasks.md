All paths under `apps/web/`; run commands from `apps/web`. Groups 1, 2 and 3 write disjoint files; group 4 writes only test files (disjoint from 1–3). Change 1 of 3 (then `upload-file-blocks-and-errors-panel`, then `upload-drop-feedback-and-remove-all-confirm`). Each **fix tripwire** below must be seen red on the pre-change tree (a missing export or text counts) before its implementation task; each **regression guard** is green before and after, and falsified by its mutant on the post-change tree via `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. State helpers and notices

Files: apps/web/src/utils/uploadSources.ts, apps/web/src/context/SnackbarContext.tsx, apps/web/src/components/page/uploadData/useUploadSources.ts

- [x] 1.1 `utils/uploadSources.ts`: add `missingColumnErrors: string[]` to `ExcelSource` and to `GeoSource.excel`, set in `readExcelSource` and `attachExcel` exactly as design Decision 3 says (`missingColumnErrors: hasNoCoordinates ? [] : fileErrors,`; `missingColumnErrors: rowsWithCoordinates > 0 ? [] : fileErrors,`; `missingColumnErrors: [],`).
- [x] 1.2 `utils/uploadSources.ts`: add `ProblemLine`, `sourceProblemLines`, `RowState`, `rowState` and `rowCounts` with the exact bodies of design Decision 3 (the lines `template: missingColumns.includes(text) ? template : null,`, `rowMark(source, index) ? "error" : isUploadable(source) ? "valid" : "excluded";` and `valid: sum(sources.filter(isUploadable).map((source) => sourceRows(source).length)),` verbatim). Fix `sourceRows`' docstring (`:427`).
- [x] 1.3 `context/SnackbarContext.tsx`: the `autoClose` option of design Decision 1 (the line `if (!autoClose) return;` verbatim, replacing the type check at `:161`).
- [x] 1.4 `useUploadSources.ts`: `notifySummary` and the `addSources`/`attach` calls of design Decision 2 (the lines `notifySummary(source);`, `} else notifyErrors(source);` and `autoClose: true,` verbatim); delete `notifyNotices` and its two calls; in the re-read effect replace the `reread.forEach(... notifyErrors ...)` block with the comment line `// The new reading notifies nothing: the file's block and the footer show it` verbatim and drop `notifyErrors` from its dependencies. Keep `notifyErrors` in the returned object.

## 2. The method pill

Files: apps/web/src/components/page/uploadData/MethodButton.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx

- [x] 2.1 `MethodButton.tsx`: prop `valid: number`, the line `const rejected = valid < loaded;` verbatim, and the colours and text of design Decision 4.
- [x] 2.2 `FarmsUploadStep.tsx:157-162, 347`: `countsByMethod` from `rowCounts`, passing `loaded={counts.listed}` and `valid={counts.valid}`.

## 3. Texts

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 The keys of design Decision 5 in both locales: es `"loadedCount_one": "{{count}} cargada"`, `"loadedCount_other": "{{count}} cargadas"`; new `validOfLoaded_one/_other` and `errorSummary_one/_other`.

## 4. Tests

Files: apps/web/src/utils/uploadSources.test.ts, apps/web/src/context/SnackbarContext.test.tsx, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/components/page/uploadData/MethodButton.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx, apps/web/src/hooks/useRemoveFarm.test.tsx

- [x] 4.1 Fixtures: add `missingColumnErrors: []` to the `ExcelSource` fixtures in `FarmsUploadStep.test.tsx:43-57`, `FarmRowsTable.test.tsx` (`excel`, `:23-40`) and `hooks/useRemoveFarm.test.tsx` (`EXCEL`, `:19-33`). `MethodButton.test.tsx:10-11` (`renderMethods`) passes `valid={0}` to both buttons.
- [x] 4.2 **Fix tripwire** (`uploadSources.test.ts`, new `describe("sourceProblemLines")`): the Excel missing "Certificación RFA" of the test at `:156` gives `[{ text: <its missing-column text>, template: "template" }]`; the joined Excel missing it (test at `:287`) gives `template: "templateGeo"`; an Excel source with row errors only gives every line `template: null`, in `sourceErrors`' order.
  Mutant: `--file apps/web/src/utils/uploadSources.ts --find 'template: missingColumns.includes(text) ? template : null,' --replace 'template: null,' --test apps/web/src/utils/uploadSources.test.ts`
- [x] 4.3 **Fix tripwire** (`uploadSources.test.ts`, new `describe("rowState")`): an Excel of 3 read rows whose row 2 has an error gives `["excluded", "error", "excluded"]` for indexes 0–2; after `withoutRow(source, 1)` indexes 0 and 2 are `"valid"`; a manual source's row is `"valid"`.
  Mutant: `--file apps/web/src/utils/uploadSources.ts --find 'isUploadable(source) ? "valid" : "excluded";' --replace '"valid";' --test apps/web/src/utils/uploadSources.test.ts`
- [x] 4.4 **Fix tripwire** (`uploadSources.test.ts`, new `describe("rowCounts")`): a valid Excel of 2 rows, an Excel of 3 rows with an error and a manual farm give `{ listed: 6, valid: 3 }`.
  Mutant: `--file apps/web/src/utils/uploadSources.ts --find 'sources.filter(isUploadable).map(' --replace 'sources.map(' --test apps/web/src/utils/uploadSources.test.ts`
- [x] 4.5 **Fix tripwire** (`SnackbarContext.test.tsx`): an `error` opened with `autoClose: true` is `role="alert"` and is gone after `advance(7000)`. The existing "keeps it until it is closed" `it.each` (`:91-101`) stays as the guard for errors without the option.
  Mutant: `--file apps/web/src/context/SnackbarContext.tsx --find 'if (!autoClose) return;' --replace 'if (type !== "success" && type !== "info") return;' --test apps/web/src/context/SnackbarContext.test.tsx`
- [x] 4.6 **Fix tripwire** (`useUploadSources.test.tsx`, with the `renderWithSnackbar` wrapper of `:197-212`): adding the `invalidThenValidExcel` file (`:129-147`, saved as `datos.xlsx`) calls `openSnackbar` exactly once, with `{ message: "1 error en datos.xlsx", type: "error", autoClose: true }`.
  Mutant: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find 'autoClose: true,' --replace 'autoClose: false,' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
  Second mutant (same test): `--find 'notifySummary(source);' --replace 'notifyErrors(source);'`
- [x] 4.7 **Fix tripwire** (`useUploadSources.test.tsx`, beside "reads the listed files again when the selected country changes" `:274-298`): after the country changes to CR and the file turns not uploadable, `openSnackbar` has not been called.
  Mutant: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find '// The new reading notifies nothing: the file'"'"'s block and the footer show it' --replace 'reread.forEach((source) => notifyErrors(source));' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
- [x] 4.8 **Fix tripwire** (`useUploadSources.test.tsx:214-271`, rewritten): adding `farmOnRowThreeExcel()` opens no warning notice and `sourceNotices(result.current.sources[0])` equals the row-3 message; attaching `farmOnRowThreeProductionExcel()` to the KMZ opens no warning notice either. Rename the two `it`s to say the notice is kept with the file.
  Mutant: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find 'notifySummary(source);' --replace 'notifySummary(source); sourceNotices(source).forEach((message) => openSnackbar({ message, type: "warning" }));' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
- [x] 4.9 **Regression guard** (`useUploadSources.test.tsx`): an Excel without coordinates added with `addExcelFiles` is not listed, and `openSnackbar` was called with an `error` whose message contains "Este Excel no tiene coordenadas" and no `autoClose`.
  Mutant: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find '} else notifyErrors(source);' --replace '}' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
- [x] 4.10 **Fix tripwire** (`MethodButton.test.tsx`): `loaded={5} valid={0}` shows "0 de 5 válidas" in `rgb(138, 77, 0)` (`FLOW_COLORS.warn`); `loaded={5} valid={5}` shows "5 cargadas" in `rgb(30, 122, 69)` (`FLOW_COLORS.ok`).
  Mutant: `--file apps/web/src/components/page/uploadData/MethodButton.tsx --find 'const rejected = valid < loaded;' --replace 'const rejected = false;' --test apps/web/src/components/page/uploadData/MethodButton.test.tsx`
- [x] 4.11 `FarmsUploadStep.test.tsx:444-445`: "3 cargadas" and "1 cargada". **Fix tripwire** (new `it`, "counts only the valid farms of a rejected file"): an Excel of 5 rows whose row 2 has an error shows "0 de 5 válidas" on "Plantilla Excel"; with a valid Excel of 3 rows added, "3 de 8 válidas". **Regression guard** in the same `it`: the list subtitle reads "3 parcelas: 3 polígonos · 1 fuente con problemas" (`uploadSummary` already skips the rejected file).
  Mutant (fix): `--file apps/web/src/utils/uploadSources.ts --find 'sources.filter(isUploadable).map(' --replace 'sources.map(' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
  Mutant (guard): `--file apps/web/src/utils/uploadSources.ts --find 'const rows = sources.filter(isUploadable).flatMap(sourceRows);' --replace 'const rows = sources.flatMap(sourceRows);' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [ ] 4.12 Run `pnpm exec vitest run src/utils/uploadSources.test.ts src/context src/components/page/uploadData src/hooks/useRemoveFarm.test.tsx src/locales`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Accept part of a file, or change `isUploadable`, `uploadSummary` or `canSubmit`.
- Change `notifyUploadErrors` or the submit path's notices.
- Change the readers' messages (`utils/excel.ts`, `utils/geoFile.ts`, `utils/geoFileJoin.ts`).
- Remove `notifyErrors` from the hook's return value (change 2 does).
- Touch `docs/`.
