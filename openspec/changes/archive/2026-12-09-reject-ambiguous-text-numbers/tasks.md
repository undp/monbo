## Notes for the coder

- Web only: no API, contract or generated file.
- Mutants run from `apps/web` with
  `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t> --expect red`.
  The identifiers in design D1–D4 (`AMBIGUOUS_NUMBER`, `isAmbiguousNumber`, `AMBIGUOUS_CORE_COLUMNS`, `ambiguousCore`) are what the `--find` strings target: keep them literal, or adapt the `--find` to the equivalent line with the same mutation and say so.
- Fix tripwires (marked **fix**) must be seen red on the tree before the fix: write the test first, run it, then implement.
- Groups 1, 2 and 3 write disjoint files (informative only; run them in order).

## 1. The predicate and custom numbers

Files: apps/web/src/utils/fieldValues.ts, apps/web/src/utils/fieldValues.test.ts

- [x] 1.1 Tests in `fieldValues.test.ts` for `isAmbiguousNumber`: true for `"1.200"`, `"12,500"`, `"-3.400"`, `" 1.200 "`; false for `"1200.5"`, `"1.5"`, `"0.500"`, `"1200.500"`, `"1.200,5"`, `"1,200.5"`, `"1200"`, `1200` (number), `null`. **Regression guard** for the false cases; the function is new, so the true cases are the **fix** (red before: the export doesn't exist).
  - Mutant: `--file src/utils/fieldValues.ts --find "[.,]\\d{3}$/" --replace "[.,]\\d{4}$/"` → red.
- [x] 1.2 Tests: `readCustomValue("1.200", "number", "es")` and `("1,200", "number", "en")` are `{ kind: "ambiguous" }` (**fix**: today `{ kind: "value" }`); `readCustomValue("1.234,5", "number", "es")` stays a value (**regression guard**, already there).
  - Mutant: `--find "if (isAmbiguousNumber(raw)) return { kind: \"ambiguous\" };" --replace ""` → red.
- [x] 1.3 Implement D1 and D2, and export `AMBIGUOUS_CORE_COLUMNS = ["productionQuantity", "area"] as const` from `fieldValues.ts` for both readers.

## 2. Geo reader

Files: apps/web/src/utils/geoFile.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Tests in `geoFile.test.ts` (a new `describe("geoFeaturesToFarmRows' ambiguous numbers")`), in `es` and `en`:
  - **fix**: `productionQuantity: "1.200"` → the row's errors have the ambiguous message naming the production quantity, `1.200` and the feature; the row's `productionQuantity` is not `1.2`.
  - **fix**: `area: "2.500"` on a point → the same, naming the area.
  - **fix**: `CANTIDAD: "1,200"` with the page in Spanish → the ambiguous error.
  - **fix**: a custom `number` field `peso` with `"2.500"` → the ambiguous error naming its label, and no `attributes.peso`.
  - **regression guard**: `"1200.5"` → `1200.5` (number) in `es` and `en` with no error; `"0.500"` → `0.5`; the number `1200` → `1200`.
  - Mutant: `--file src/utils/geoFile.ts --find "AMBIGUOUS_CORE_COLUMNS.filter(" --replace "([] as string[]).filter("` → red (core cases).
  - Mutant: `--file src/utils/geoFile.ts --find "&& !isAmbiguousNumber(value)" --replace ""` → red (the row value becomes 1.2).
- [x] 2.2 Implement D3, with the `common:geoFile:ambiguousNumber` key in both locales (D5).

## 3. Excel reader

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/excel.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Tests in `excel.test.ts`, with a workbook whose cells are written as text (`t: "s"`), as the existing loader tests build them:
  - **fix**: English page, "Production quantity" text `"1.200"` on row 4 → an error naming the column, the value and row 4; the source's `errorMessages` include it.
  - **fix**: Spanish page, "Superficie [hectáreas]" text `"2,500"` → the ambiguous error.
  - **fix**: a custom `number` field with text `"1.200"` → the ambiguous error, not "Valor inválido", and no `attributes`.
  - **regression guard**: a number cell `1200` and the text `"1200.5"` (English) give no error.
  - Mutant: `--file src/utils/excel.ts --find "AMBIGUOUS_CORE_COLUMNS.filter(" --replace "([] as string[]).filter("` → red.
- [x] 3.2 Implement D4 with the `common:parseFileError:ambiguousNumber` key in both locales (D5).

## 4. Verify

- [x] 4.1 From `apps/web`: `pnpm exec vitest run src/utils/fieldValues.test.ts src/utils/geoFile.test.ts src/utils/excel.test.ts src/locales/locales.test.ts src/utils/uploadExamples.test.ts`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
- [x] 4.2 The example files still upload without errors (`uploadExamples.test.ts`): none has an ambiguous text number.
