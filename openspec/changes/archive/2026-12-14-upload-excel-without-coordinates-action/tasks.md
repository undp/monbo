All paths are under `apps/web/`. Run commands from `apps/web`.

This is change 4 of the batch of PR #282. It starts from the three archived `2026-12-14-upload-*` changes: `lastDrop`, `remember`, `dropSummary`, `DropSummary`, and `addSources` returning the listed keys.

Groups 1, 2 and 3 write disjoint files. Group 4 writes only test files, disjoint from all three. Group 5 writes nothing.

Each **fix tripwire** must be seen red on the tree as it is before its implementation task; a missing text, button or return field counts as red. Each **regression guard** is green before and after, and its mutant must make it fail on the post-change tree. Run every mutant with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Every `--find` below is single-site only if the lines that design.md marks "written exactly" are written as given there.

## 1. The hook and the reader

Files: src/components/page/uploadData/useUploadSources.ts, src/utils/uploadSources.ts

- [x] 1.1 `utils/uploadSources.ts` `readExcelSource`: `errorMessages` of a source without coordinates becomes `[t("common:farmsUpload:excelWithoutCoordinates", { name: file.name, ...AS_TEXT })]`, with `{ name: file.name, ...AS_TEXT }` on one line (design Decision 3). Rewrite the comments at `:58` and `:118-120`.
- [x] 1.2 `useUploadSources.ts` `addSources`: collect the refused sources in `leftOut`, stop notifying them, and resolve to `{ added, leftOut }` (design Decision 1). Leave the generation check where it is, before `keep`.
- [x] 1.3 `useUploadSources.ts`: add `notifyShown`, written exactly as in design Decision 2, and make `notifySummary` call it. After this, `autoClose: true` appears once in the file.
- [x] 1.4 `useUploadSources.ts`: `addExcelFiles` notifies each Excel left out through `notifyShown` with the `excelWithoutCoordinates` text and its `name`, and resolves to `{ added, withoutCoordinates }`. Its last line must be written exactly as given in design Decision 1. `addGeoFiles` and `addGeoFileWithExcel` resolve to `.added` (`Promise<string[]>`). Update the doc comment of `addExcelFiles`.
- [x] 1.5 `useUploadSources.ts`: delete `notifyErrors` and the `notifyUploadErrors` import, which no longer have a caller. Import `ExcelSource` and `AS_TEXT` (`@/utils/asText`).

## 2. Method 1's line and its button

Files: src/components/page/uploadData/FarmsUploadStep.tsx

- [x] 2.1 Add the `excelWithoutCoordinates` state and the new `onDrop` of method 1 from design Decision 5. The line `setExcelWithoutCoordinates(withoutCoordinates);` must be written exactly.
- [x] 2.2 Add the module-local `WithoutCoordinatesLine` from design Decision 4. Make method 1's control a column holding the `DropZone` and then one line per file, outside the `DropZone`. `summary={dropSummary("excel")}` stays on the `DropZone`.
- [x] 2.3 Add `moveToGeoExcel`, written exactly as in design Decision 5, and wire each line's button to it with its file.

## 3. Texts

Files: src/locales/es/common.json, src/locales/en/common.json

- [x] 3.1 Replace the value of `farmsUpload.excelWithoutCoordinates`, and add `farmsUpload.cards.excel.withoutCoordinates` and `farmsUpload.cards.excel.useInGeoExcel`, in both locales, with the exact texts of design Decision 7.

## 4. Tests

Files: src/utils/uploadSources.test.ts, src/components/page/uploadData/useUploadSources.test.tsx, src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 4.1 **Fix tripwire** (`uploadSources.test.ts`).
  - The tests "keeps only the without-coordinates message for an Excel without coordinates" (`:171-180`) and "explains that an Excel without coordinates is joined to a geo file" (`:196-206`) expect `sourceErrors(source)` to equal `["datos.xlsx no tiene coordenadas"]`. The second test keeps `isUploadable(source) === false`.
  - Mutant: `--file apps/web/src/utils/uploadSources.ts --find '{ name: file.name, ...AS_TEXT }' --replace '{ name: "", ...AS_TEXT }' --test apps/web/src/utils/uploadSources.test.ts`
- [x] 4.2 **Fix tripwire** (`useUploadSources.test.tsx`). Replace "keeps the sticky error notice of an Excel without coordinates, which isn't listed" (`:340-353`) with "opens one short notice that closes by itself for an Excel without coordinates, and returns the file".
  - Keep the `productionExcel()` file in a variable and pass it to `addExcelFiles`.
  - `result.current.sources` is `[]`.
  - `openSnackbar` is called once, with exactly `{ message: "datos.xlsx no tiene coordenadas", type: "error", autoClose: true }`.
  - The promise resolves to `{ added: [], withoutCoordinates: [file] }`, where `withoutCoordinates[0]` is that same `File` (`toBe`).
  - Mutant A: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find 'type: "error", autoClose: true' --replace 'type: "error"' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
  - Mutant B: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find 'withoutCoordinates: withoutCoordinates.map(({ file }) => file)' --replace 'withoutCoordinates: []' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
- [x] 4.3 **Fix tripwire** (`useUploadSources.test.tsx`, "returns the keys of the files it listed, not of one left out", `:324-338`). It is red before the change because the return's shape changes; the listed keys it keeps checking are existing behaviour.
  - Type `added` as the new return.
  - Expect `{ added: [result.current.sources[0].key], withoutCoordinates: [<the productionExcel file>] }`.
  - The test "opens one self-closing summary notice for a file added with errors" (`:219-235`) stays unchanged and green, since `notifySummary` now goes through `notifyShown`.
  - Mutant: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find 'added.push(source.key);' --replace '' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
- [x] 4.4 `FarmsUploadStep.test.tsx`: in `uploadState` (`:86-98`), `addExcelFiles` becomes `vi.fn().mockResolvedValue({ added: [], withoutCoordinates: [] })`. The mocks at `:545`, `:573` and `:584` resolve to `{ added: [...the same keys], withoutCoordinates: [] }`. Make `renderStep` take an optional language (default `"es"`) for `createTestI18n`.
- [x] 4.5 **Fix tripwire** (`FarmsUploadStep.test.tsx`, inside `describe("a drop")`, "offers method 3 for an Excel without coordinates").
  - Setup: `uploadState([])`, with `addExcelFiles` resolving to `{ added: [], withoutCoordinates: [new File(["x"], "fincas.xlsx")] }`. Then `dropExcel(upload)`.
  - Assertions after the drop:
    - "fincas.xlsx no tiene coordenadas." is shown;
    - `scrollIntoView` was not called;
    - `zone().queryByRole("button", { name: "Usarlo en «Archivo geográfico + Excel»" })` is `null`, because the line sits outside the drop zone;
    - `screen.getByRole("button", { name: "Usarlo en «Archivo geográfico + Excel»" })` exists.
  - Click it. Then:
    - `method(/^Archivo geográfico \+ Excel/)` has `aria-checked="true"` and is `document.activeElement`;
    - the text "fincas.xlsx" (the Excel zone's chip) and "Falta el archivo geográfico para agregar los polígonos a la lista" are shown;
    - `upload.addGeoFileWithExcel` was not called.
  - Click `method(/^Plantilla Excel/)`: "fincas.xlsx no tiene coordenadas." is no longer shown.
  - Mutant A: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'setMethod("geoExcel");' --replace 'setMethod("excel");' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
  - Mutant B: `--find 'setExcelWithoutCoordinates(withoutCoordinates);' --replace 'setExcelWithoutCoordinates([]);'` (same file and test)
  - Mutant C: `--find 'key === "geoExcel")]?.focus()' --replace 'key === "geoExcel")]?.blur()'` (same file and test)
- [x] 4.6 **Fix tripwire** (`FarmsUploadStep.test.tsx`, "joins the Excel at once when method 3 has its geo file, and replaces an Excel waiting there").
  - Case 1:
    - select method 3 and drop `lotes.geojson` on its first `input[type=file]`;
    - select "Plantilla Excel" and drop, with `addExcelFiles` resolving to `{ added: [], withoutCoordinates: [sheet] }` (`sheet` is `fincas.xlsx`);
    - press the button: `addGeoFileWithExcel` is called with `(geo, sheet)`.
  - Case 2, in a new render:
    - select method 3 and drop `datos.xlsx` on its Excel input (the second `input[type=file]`);
    - go to method 1, drop, and press the button;
    - the Excel zone shows "fincas.xlsx", and "datos.xlsx" is not shown.
  - Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'choosePairFile("excel", moved);' --replace '' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 4.7 **Fix tripwire** (`FarmsUploadStep.test.tsx`, "keeps one line per file left out until the next drop on method 1").
  - Setup: `uploadState([excel([row("F1")])])`, with `addExcelFiles` resolving to `{ added: [], withoutCoordinates: [a.xlsx, b.xlsx] }`. Drop: two lines and two buttons, and no drop summary.
  - Press the second button, then select "Plantilla Excel":
    - only "a.xlsx no tiene coordenadas." is shown.
  - Select `method(/^Archivo geográfico(?! \+)/)`:
    - the line is not shown;
    - select "Plantilla Excel" again and it is back.
  - Make `addExcelFiles` resolve to `{ added: ["excel-1"], withoutCoordinates: [] }`, the key of the listed source, and drop again:
    - no line is shown;
    - the zone reads "fincas.xlsx · 1 parcela" (check the singular against `farmCount_one`).
  - Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'current.filter((item) => item !== moved)' --replace '[]' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 4.8 **Fix tripwire** (`FarmsUploadStep.test.tsx`, "offers method 3 in English").
  - Render with `"en"` and drop as in 4.5, with `farms.xlsx`.
  - Expect "farms.xlsx has no coordinates." and a button named "Use it in “Geo file + Excel”".
  - Mutant: `--file apps/web/src/locales/en/common.json --find '"useInGeoExcel": "Use it in “Geo file + Excel”"' --replace '"useInGeoExcel": "Use it"' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`

## 5. Checks

Files: none

- [ ] 5.1 From `apps/web`, run `pnpm exec tsc --noEmit`, `pnpm run lint` (no new warning in the touched files), `pnpm test` (this includes `src/locales/locales.test.ts` and `src/config/typeScale.test.ts`) and `pnpm run build`. All must pass. Run each mutant named in group 4 and confirm FALSIFIED.
