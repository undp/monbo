All paths are under `apps/web/`. Run commands from `apps/web`. This is change 2 of 3. It starts from change 1 (`upload-file-state-and-error-summary`) and its `ProblemLine`, `sourceProblemLines`, `rowState` and `missingColumnErrors`.

Groups 1 and 2 write disjoint files. Group 3 writes only test files, disjoint from both.

Each **fix tripwire** must be seen red on the tree before its implementation task. A missing file, export, text or column counts as red. Each **regression guard** must be green before and after. Its mutant, run on the post-change tree, must turn it red: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Blocks, panel and table

Files: apps/web/src/components/page/uploadData/SourceBlock.tsx, apps/web/src/components/page/uploadData/UploadErrorsPanel.tsx, apps/web/src/components/page/uploadData/FileNotice.tsx, apps/web/src/components/page/uploadData/FarmRowsTable.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/useUploadSources.ts

- [x] 1.1 New `UploadErrorsPanel.tsx`, as in design Decision 3. Write the expressions `lines.slice(0, MAX_PANEL_LINES)` and `{line.template && (` exactly as given.
- [x] 1.2 `FileNotice.tsx`, as in design Decision 2. The new props replace `onShowErrors`. Write these lines exactly as given:
  - `const headerLine = lines[0]?.text === problem ? lines[0] : null;`
  - `const notices = sourceNotices(source);`
  - `{headerLine?.template && (`

  The toggle shows for `lines.length > 0`. Use `aria-expanded` and `aria-controls` as in the design, plus the notice lines. Update the doc comment.
- [x] 1.3 New `SourceBlock.tsx` with `sourceBlockId`, as in design Decision 1. Write `onToggleErrors={() => setErrorsOpen((open) => !open)}` and `t("common:farmsUpload:table:drawnLabel")` exactly as given.
- [x] 1.4 `FarmRowsTable.tsx`, as in design Decision 4:
  - Add the `label` prop.
  - Replace the Origen header and cell with Estado: `header("state")`.
  - Add `ROW_TINT` and `EXCLUDED_ROW` (comment included).
  - Inside the row map, write these two lines exactly:
    - `const state = rowState(source, index);`
    - `const tint = state === "error" ? ROW_TINT[mark?.tone ?? "bad"] : undefined;`
  - Give the row `sx={{ ...(state === "excluded" ? EXCLUDED_ROW : {}), backgroundColor: tint }}`.
  - Update the doc comment, which mentions "where it came from".
- [x] 1.5 `FarmsUploadStep.tsx:385-437`: render the blocks of design Decision 1 in place of the stacked `FileNotice`s and the single table. Remove the `FileNotice` and `FarmRowsTable` imports and `onShowErrors`.
- [x] 1.6 `useUploadSources.ts`: remove `notifyErrors` from the returned object (`:252`). It stays inside the hook.

## 2. Texts

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Add the keys of design Decision 5 to both locales. Change `parseFileError.missingColumn` to es `"Falta la columna obligatoria «{{column}}»."` and en `"The mandatory column \"{{column}}\" is missing."`. Remove `farmsUpload.table.origin` and `farmsUpload.showErrors`.

## 3. Tests

Files: apps/web/src/components/page/uploadData/SourceBlock.test.tsx, apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/utils/uploadSources.test.ts, apps/web/src/utils/uploadFieldsReader.test.ts

- [x] 3.1 Update the tests that quote the missing-column text to the new one: `uploadFieldsReader.test.ts:255-256`, `uploadSources.test.ts:163, 299` (and the change 1 `sourceProblemLines` test) and `useUploadSources.test.tsx:537` (`MISSING_RFA`). Remove `notifyErrors` from `uploadState` (`FarmsUploadStep.test.tsx:97`). Pass `label` in `FarmRowsTable.test.tsx` `renderTable` (`:49-56`).
- [x] 3.2 **Fix tripwire** (new `SourceBlock.test.tsx`, "opens the file's errors in its block, not in notices"):
  - Setup: render a `kind="file"` block for an `ExcelSource` named `fincas.xlsx` with 3 row errors. Wrap it in `SnackbarContext.Provider` with an `openSnackbar` mock and in `DataContext.Provider value={makeDataContext({...})}` (as `FarmsUploadStep.test.tsx:116-125` does).
  - Before the click: the button "Ver errores (3): fincas.xlsx" has `aria-expanded="false"` and no list named "Errores de fincas.xlsx" is shown.
  - After a click: `aria-expanded="true"` and the button reads "Ocultar errores". The list has 3 `listitem`s with the 3 texts in `sourceErrors` order. `openSnackbar` is not called.
  - After a second click: the list is gone.

  Mutant: `--file apps/web/src/components/page/uploadData/SourceBlock.tsx --find 'onToggleErrors={() => setErrorsOpen((open) => !open)}' --replace 'onToggleErrors={() => undefined}' --test apps/web/src/components/page/uploadData/SourceBlock.test.tsx`
- [x] 3.3 **Fix tripwire** (`SourceBlock.test.tsx`, "offers the template next to a missing column"):
  - Setup: render a block for an `ExcelSource` whose `errorMessages` and `missingColumnErrors` are both `["Falta la columna obligatoria «Certificación RFA»."]`, in a DataContext with `selectedCountry: "CO"` and the default fields, with `file-saver` mocked.
  - The header reads that text and has no "paso de carga".
  - Clicking its "Descargar plantilla" saves `m1-upload-file-template-co-es.xlsx`.
  - After "Ver errores (1)" the panel's line also has a "Descargar plantilla".
  - For a `GeoSource` whose `excel.missingColumnErrors` holds the text, the saved file is `m1-upload-file-template-geo-co-es.xlsx`.

  Mutant (header): `--file apps/web/src/components/page/uploadData/FileNotice.tsx --find '{headerLine?.template && (' --replace '{false && (' --test apps/web/src/components/page/uploadData/SourceBlock.test.tsx`
  Mutant (panel): `--file apps/web/src/components/page/uploadData/UploadErrorsPanel.tsx --find '{line.template && (' --replace '{false && ('`
- [x] 3.3b **Fix tripwire** (`uploadSources.test.ts:156-166`, "lists an Excel missing a required column…", with the text updated in 3.1): `sourceErrors` equals `["Falta la columna obligatoria «Certificación RFA»."]`. It must be red before 2.1.
  Mutant: `--file apps/web/src/locales/es/common.json --find '"missingColumn": "Falta la columna obligatoria «{{column}}».",' --replace '"missingColumn": "Falta la columna obligatoria «{{column}}». Descarga la plantilla actualizada desde el paso de carga y copia tus datos en ella.",' --test apps/web/src/utils/uploadSources.test.ts`
- [x] 3.4 **Fix tripwire** (`SourceBlock.test.tsx`): a source with 150 errors, opened, shows 101 `listitem`s, the last reading "Y 50 problemas más".
  Mutant: `--file apps/web/src/components/page/uploadData/UploadErrorsPanel.tsx --find 'lines.slice(0, MAX_PANEL_LINES)' --replace 'lines' --test apps/web/src/components/page/uploadData/SourceBlock.test.tsx`
- [x] 3.5 **Fix tripwire** (`SourceBlock.test.tsx`): an `ExcelSource` with `notices: ["La fila 3 es la del ejemplo y no se lee. Si es una parcela, muévela a la fila 4 o más abajo."]` and no errors shows that text in its block, and there is no "Ver errores" and no `alert`.
  Mutant: `--file apps/web/src/components/page/uploadData/FileNotice.tsx --find 'const notices = sourceNotices(source);' --replace 'const notices: string[] = [];' --test apps/web/src/components/page/uploadData/SourceBlock.test.tsx`
- [x] 3.6 **Fix tripwire** (`SourceBlock.test.tsx`): a `kind="drawn"` block with 2 manual farms shows "Dibujo" and "2 parcelas", a table named "Parcelas dibujadas" whose rows read "Válida", and 2 edit buttons.
  Mutant: `--file apps/web/src/components/page/uploadData/SourceBlock.tsx --find 't("common:farmsUpload:table:drawnLabel")' --replace '""' --test apps/web/src/components/page/uploadData/SourceBlock.test.tsx`
- [x] 3.7 **Fix tripwire** (`FarmRowsTable.test.tsx`, "shows each row's state, tints the row with an error and mutes the excluded ones"), with the existing `excel([])` fixture, which is rejected and whose row 2 has the error:
  - The header row has "Estado" and no "Origen".
  - Row F02 reads "Con error" and its `tr` has `backgroundColor` `rgb(253, 236, 235)`.
  - Rows F01 and F03 read "Excluida" and their ID text has `color` `rgb(84, 106, 128)`.
  - A valid source's rows read "Válida", with no background and the ID in `rgb(11, 37, 69)`.

  Mutants (same test): `--file apps/web/src/components/page/uploadData/FarmRowsTable.tsx --find 'const tint = state === "error" ? ROW_TINT[mark?.tone ?? "bad"] : undefined;' --replace 'const tint = undefined;' --test apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx`, then `--find 'state === "excluded" ? EXCLUDED_ROW : {}' --replace '{}'`, then `--find 'const state = rowState(source, index);' --replace 'const state: RowState = "valid";'`
- [x] 3.8 **Fix tripwire** (`FarmsUploadStep.test.tsx:463-481`, rewritten as "groups the rows by file, with their state and a delete button"):
  - With `fincas.xlsx` (F1, F2 point) and a drawn F4, the table "Parcelas de fincas.xlsx" has the cells `["F1","Ana","Cacao","48,5 kg","Polígono","Válida"]` and `["F2","Ana","Cacao","48,5 kg","Punto","Válida"]`.
  - The table "Parcelas dibujadas" has `["F4","José","Cacao","48,5 kg","Polígono","Válida"]`.
  - No `columnheader` reads "Origen". The delete and edit assertions stay.

  Mutant: `--file apps/web/src/components/page/uploadData/FarmRowsTable.tsx --find 'header("state")' --replace 'header("origin")' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 3.9 **Regression guard** (`FarmsUploadStep.test.tsx:483-501`): get the table by its new name "Parcelas de fincas.xlsx". It still shows fewer than 100 rows of the 2000, starting at F1, with `aria-rowcount` "2001".
  Mutant: `--file apps/web/src/components/page/uploadData/FarmRowsTable.tsx --find 'const virtualize = rows.length > VIRTUALIZE_FROM;' --replace 'const virtualize = false;' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 3.10 `FarmsUploadStep.test.tsx:503-521` ("shows a file's problem and its actions above the rows"), renamed "…in its block": keep its assertions. Add that "Ver errores (12): lotes.kmz" is shown with `aria-expanded="false"`. The KMZ fixture has no rows, so `queryByRole("table")` stays null.
- [x] 3.11 Run `pnpm exec vitest run src/components/page/uploadData src/utils src/locales src/config/typeScale.test.ts`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Change the readers (`utils/excel.ts`, `utils/geoFile.ts`, `utils/geoFileJoin.ts`) beyond the locale text they read.
- Use `opacity` to dim the excluded rows: the muted colour keeps AA.
- Remove Origen from the results (`ValidationResultsTable.tsx`, `polygonValidation.json`).
- Change the submit order, `canSubmit` or the footer.
- Touch `docs/`.
