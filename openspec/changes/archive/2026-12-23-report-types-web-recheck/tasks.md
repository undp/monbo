Groups 1–3 write disjoint files. Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch` (CLAUDE.md).

## 1. The form's check as a pure helper

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts

- [x] 1.1 Add `manualRowMissing(row, fields, language): FieldName[]` (design D2) right after `missingFields`, with a doc comment. Write its point test exactly as `row.geometryType === "Point"`; placed there, it is the file's first occurrence of that text (`rowToValues` has the second), which the mutant in 4.3 targets.

## 2. Drawn farms in the upload list

Files: apps/web/src/utils/uploadSources.ts, apps/web/src/components/page/uploadData/useUploadSources.ts

- [x] 2.1 In `uploadSources.ts`, add `readWith` and `problems` to `ManualSource` (D1), with comments. Add `checkManualSource` (D2) and use it in `rereadSources`'s `case "manual"`. Update the doc comment of `rereadSources`.
- [x] 2.2 Change `sourceErrors`, `rowMark` and `isReadForCountry` per D3 and D4, and their doc comments. Write the manual branch of `isReadForCountry` exactly as given in D3.
- [x] 2.3 In `useUploadSources.ts`, make `saveManual` set `readWith: fields` and `problems: NO_ROW_PROBLEMS` on both a new and an edited farm (D4). Update the effect's comment: drawn farms are checked again too.

## 3. Texts

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Add `farmsUpload.manualFieldMissing` in both locales (D5).

## 4. Tests

Files: apps/web/src/utils/uploadSources.test.ts, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/components/page/uploadData/SourceBlock.test.tsx, apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 4.1 Add `readWith` and `problems` to every typed `ManualSource` fixture (`uploadSources.test.ts:119`, `SourceBlock.test.tsx:66`, `FarmRowsTable.test.tsx:46`, `:117`, `FarmsUploadStep.test.tsx:82`). The existing drawn-farm assertions (a drawn farm is "Cargada", has no mark, is uploadable, keeps its edit during a re-read) stay as **regression guards** for a farm checked with the current fields.
- [x] 4.2 `uploadSources.test.ts`, **fix tripwires** for "A drawn farm is checked again when the fields change":
  - `isReadForCountry` is false for a drawn farm whose `readWith` is another array, and true while the fields load;
  - `rereadSources` gives a drawn farm without crop type, under fields where `cropType` is required, one problem whose text is the Spanish message of the spec's first scenario, and `readWith` the new array;
  - under fields where it is optional, no problem;
  - a custom required field missing gives a problem with the custom field's label;
  - `rowMark` of that farm is `"warn"`, and `sourceErrors` lists the message.

  Mutant: `--file src/utils/uploadSources.ts --find 'source.kind === "manual" ? fieldsLoading || source.readWith === fields :' --replace 'source.kind === "manual" ? true :' --test src/utils/uploadSources.test.ts`.
- [x] 4.3 `ManualFarmModalForm.test.ts`, **fix tripwire**: `manualRowMissing` of a point row without area lists `area`, and of a polygon row with every mandatory datum lists nothing. Mutant: `--file src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find 'row.geometryType === "Point"' --replace 'false' --test src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts`.
- [x] 4.4 `useUploadSources.test.tsx`, **fix tripwires**:
  - with a drawn farm saved under one fields array, re-rendering with another array where its missing datum is required makes the source not uploadable; re-rendering while `fieldsLoading` keeps the last check and doesn't count as reading;
  - saving the farm again from the form clears its problems.

  Mutant: `--file src/components/page/uploadData/useUploadSources.ts --find 'problems: NO_ROW_PROBLEMS' --replace 'problems: { otherCountry: null, errors: ["x"], missing: [] }' --test src/components/page/uploadData/useUploadSources.test.tsx`. Write `problems: NO_ROW_PROBLEMS` once per branch of `saveManual`; the mutant hits the first.
- [ ] 4.5 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
