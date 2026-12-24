Groups 1 and 2 write disjoint files; group 3 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>` (paths relative to `apps/web`). Needs `eudr-flag-api` and `eudr-flag-web-types` applied.

## 1. Template marks and look

Files: apps/web/src/utils/uploadTemplate.ts, apps/web/src/utils/excelLook.ts, apps/web/src/utils/resultsExport.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 In `uploadTemplate.ts`, add `eudr: boolean` to `TemplateColumnSpec` (with a doc comment) and set it in `templateColumns` from `field.eudr` for every column it returns (custom, single-column and multi-column). Write each assignment as `eudr: field.eudr` (design D1).
- [x] 1.2 In `buildUploadTemplate`, write row 1 with `markOf` as in design D2. Write the EUDR part exactly as `column.eudr ? eudrMark : null`. Pass `{ eudr: column.eudr }` to `styleSheetCell`.
- [x] 1.3 In `excelLook.ts`, give `styleSheetCell` a third parameter `options: { eudr?: boolean } = {}`. On row 2 with `options.eudr`, write the fill exactly as `cell.fill = solidFill(MONBO_COLORS.leafLight);` and the font as `font(MONBO_COLORS.onLeafLight, { bold: true })`; every other case is unchanged. Update the doc comment (design D3).
- [x] 1.4 In `resultsExport.ts`, add `eudr: false` to the fallback literal of `exportColumns`. Nothing else: `exportTemplateRows` and the export writer keep ignoring `eudr`.
- [x] 1.5 In both `common.json`, add `uploadTemplate.eudr` ("EUDR"). Done when `src/locales/locales.test.ts` passes.

## 2. The upload step's EUDR warning

Files: apps/web/src/utils/uploadFields.ts, apps/web/src/components/page/uploadData/EudrGapsBanner.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 In `utils/uploadFields.ts`, add `EudrGap` and `eudrGaps` (design D5). Import `FarmRow` with `import type`. Write the field filter exactly as `field.kind !== "core" && field.eudr` and the builtin check exactly as `FIELD_COLUMNS[field.id].some((column) => !filled(row[column]))`.
- [x] 2.2 Create `components/page/uploadData/EudrGapsBanner.tsx` (design D6): an MUI `Alert` with `severity="warning"` and `role="status"`, no custom font size or outline. Labels by `i18n.language` (`en` → `en`, else `es`), interpolated with `AS_TEXT`.
- [x] 2.3 In `FarmsUploadStep.tsx`, compute the rows exactly as `const eudrRows = sources.filter(isUploadable).flatMap(sourceRows);` and render `<EudrGapsBanner rows={eudrRows} fields={fields} />` as the first child of the non-empty `list`. Don't touch `canSubmit`, `footerReason` or the summary.
- [x] 2.4 In both `common.json`, add `farmsUpload.eudrGaps.summary_one`, `summary_other` and `hint` with the copy of design D6.

## 3. Tests

Files: apps/web/src/utils/uploadTemplate.test.ts, apps/web/src/utils/uploadFields.test.ts, apps/web/src/components/page/uploadData/EudrGapsBanner.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 3.1 `utils/uploadTemplate.test.ts`:
  - change "has the static %s template's rows 1 to 3 with the default fields" to design D4: rows 2 and 3 equal the fixture; row 1 equals the fixture's row 1 with `" · EUDR"` appended on every column whose key is in a pinned `DEFAULT_EUDR_COLUMNS` (only those present in the variant). Rename it "has the static %s template's rows 2 and 3, and its row 1 with the EUDR marks". Never regenerate the fixtures;
  - **fix tripwire** (new behaviour, red before) "marks an optional EUDR field with EUDR only, a required one with both": `rfa({ required: false, eudr: true })` gives `"EUDR"`, `rfa({ required: true, eudr: true })` gives `"OBLIGATORIO · EUDR"` / `"MANDATORY · EUDR"`, `rfa({ eudr: false })` keeps `MARK`. Mutant: `--file src/utils/uploadTemplate.ts --find 'column.eudr ? eudrMark : null' --replace 'null' --test src/utils/uploadTemplate.test.ts`;
  - tests that find a mandatory column with `=== MARK[locale]` (`uploadTemplate.test.ts:198`, `:214`) switch to `startsWith(MARK[locale])`, so a required EUDR column still counts as marked;
  - "never marks the documents" keeps passing; extend it to assert no document cell contains "EUDR";
  - in "colors the %s template's rows 1 to 3", expect row 1's value from `mandatory`/`eudr` as above and row 2's fill `leafLight` with `onLeafLight` bold text on columns where `column.eudr`, `blueTint` with `ink` elsewhere. **Fix tripwire**. Mutant: `--file src/utils/excelLook.ts --find 'cell.fill = solidFill(MONBO_COLORS.leafLight);' --replace 'cell.fill = solidFill(MONBO_COLORS.blueTint);'`;
  - **fix tripwire** "gives each column its field's EUDR flag": with the default fields, `templateColumns(...).filter((c) => c.eudr).map((c) => c.key)` equals the variant's `DEFAULT_EUDR_COLUMNS`. Mutant: `--find 'eudr: field.eudr' --replace 'eudr: false'`.
- [x] 3.2 **Regression guard** (unchanged test): `utils/resultsExport.test.ts`'s "equal the static template's rows 1 to 3 over its columns, without fetching" stays green and pins that downloads carry no EUDR mark. Mutant (post-change tree): `--file src/utils/resultsExport.ts --find 'columns.map((column) => (column.mandatory ? mark : ""))' --replace 'columns.map((column) => (column.eudr ? "EUDR" : column.mandatory ? mark : ""))' --test src/utils/resultsExport.test.ts`.
- [x] 3.3 `utils/uploadFields.test.ts`, `describe("eudrGaps")`, with the default fields where `productionDate` and `production` are made optional:
  - **fix tripwire** "counts each farm once and each field apart": 3 rows, 2 without quantity, 1 without date → `farms: 3`, gaps `productionDate: 1`, `production: 2`, in that order;
  - **fix tripwire** "a quantity without its unit lacks production": a row with quantity and no unit counts for `production`. Mutant: `--file src/utils/uploadFields.ts --find 'FIELD_COLUMNS[field.id].some(' --replace 'FIELD_COLUMNS[field.id].every(' --test src/utils/uploadFields.test.ts`;
  - "reads a custom field from attributes": a custom field with `eudr: true` and a row without `attributes` counts it; a row with a blank string too;
  - "ignores fields not marked": `cropType` with `eudr: false` and no crop type → no gap;
  - **fix tripwire** "never checks core fields": a row without `producerName` → no gap. Mutant: `--find 'field.kind !== "core" && field.eudr' --replace 'field.eudr'`;
  - "without fields, nothing": `eudrGaps(rows, null)` is `{ farms: 0, gaps: [] }`.
- [x] 3.4 New `EudrGapsBanner.test.tsx` (render with `createTestI18n`):
  - Spanish: the summary «3 parcelas sin datos necesarios para la EUDR: Fecha producción (1), Producción (2).» and the hint, inside an element with role `status`;
  - English with one farm: "1 farm without data needed for the EUDR: Production (1).";
  - nothing rendered when no gap and when `fields` is `null`.
- [x] 3.5 `FarmsUploadStep.test.tsx` (build sources with the file's helpers, fields through `makeDataContext({ uploadFields })`):
  - **fix tripwire** "warns about farms without EUDR data and doesn't block": an uploadable Excel source whose rows lack the (optional, EUDR) production date shows the warning above the list, and the step's button is enabled;
  - **fix tripwire** "leaves out sources that can't be uploaded": the same rows in a source with an error show no warning. Mutant: `--file src/components/page/uploadData/FarmsUploadStep.tsx --find 'const eudrRows = sources.filter(isUploadable).flatMap(sourceRows);' --replace 'const eudrRows = sources.flatMap(sourceRows);' --test src/components/page/uploadData/FarmsUploadStep.test.tsx`;
  - on a phone (`stubViewportWidth(375)`), the warning is rendered (no layout assertion beyond presence).
- [ ] 3.6 Done when `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass (including `typeScale.test.ts`, `focusRing.test.tsx`, `locales.test.ts`, `excelTemplates.test.ts` and `resultsExport.test.ts` unchanged).
