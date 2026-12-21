## 1. Grammar and the out-of-range check

Files: apps/web/src/utils/fieldValues.ts, apps/web/src/utils/fieldValues.test.ts

- [x] 1.1 Fix tripwires first, red on the unchanged tree, in `fieldValues.test.ts`: `isTextNumber("0.500", "es")` and `isTextNumber("0,500", "en")` are false; `isInvalidCoreNumber("0.500", "es")` is true. Regression guards: `isTextNumber("0,5", "es")`, `isTextNumber("0.5", "en")`, `isTextNumber("1.234,5", "es")`, `isTextNumber("1,234.5", "en")` stay true.
- [x] 1.2 Change the grouped alternative of both `NUMBER_FORMATS` patterns to start with `[1-9]\d{0,2}`, equal to `apps/api/app/utils/numbers.py`.
- [x] 1.3 Add `isOutOfRangeCoreNumber(raw, language)` (design.md, decision 2) with tests: `-3` and `"-3"` true; `Number.POSITIVE_INFINITY` and `"9".repeat(400)` true; `0`, `"0"`, `3.5`, `"3,5"` (es) false; an unreadable text such as `"abc"` false (the invalid check owns it).

## 2. Readers

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/excel.test.ts, apps/web/src/utils/geoFile.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Fix tripwires first, red on the unchanged tree: in `excel.test.ts`, an Excel whose row has the number `-3` as area gives the out-of-range error naming the column, `-3` and the row, and the source is not uploadable; a text of 400 nines as production quantity gives the same error. In `geoFile.test.ts`, a feature with area `-3` gives `common:geoFile:outOfRangeNumber` naming the feature. Regression guard: area `0` gives no number error in both readers.
- [x] 2.2 In both readers' `CORE_NUMBER_COLUMNS.flatMap`, add the third branch after ambiguous and invalid: `isOutOfRangeCoreNumber(value, language)` → `outOfRangeNumber`, with the same params as `invalidNumber`.
- [x] 2.3 Add `parseFileError.outOfRangeNumber` and `geoFile.outOfRangeNumber` to both `common.json` files with the texts of design.md, decision 3.

## 3. Manual form

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 3.1 Fix tripwire first, red on the unchanged tree, in `ManualFarmModalForm.test.ts`: a point with area `"9".repeat(400)` gets the `"positive"` error. Regression guard: area `"0"` and `"-3"` still get `"positive"`; `"3,5"` (es) has no error.
- [x] 3.2 In `positiveNumber`, set `"positive"` when `!Number.isFinite(value) || value <= 0`.
- [x] 3.3 Change `"positive"` in `locales/{es,en}/manualFarm.json` to «Debe ser un número positivo y finito» / "Must be a positive, finite number". Update any test that asserts the old text.
- [x] 3.4 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm exec vitest run src/utils src/components/page/uploadData src/locales`.

Groups 1, 2 and 3 write disjoint files except the locale files of groups 2 and 3, which are different files (`common.json` vs `manualFarm.json`).

Minimal mutants (post-change tree, each turns its test red):
- `--file apps/web/src/utils/fieldValues.ts --find 'es: /^-?[1-9]\d{0,2}' --replace 'es: /^-?\d{1,3}' --test src/utils/fieldValues.test.ts` (match the literal as written).
- Out-of-range sign: `--file apps/web/src/utils/fieldValues.ts --find '< 0' --replace '< -3' --test src/utils/fieldValues.test.ts` (the occurrence inside `isOutOfRangeCoreNumber`; include more context if `< 0` occurs elsewhere).
- Reader branch: `--file apps/web/src/utils/excel.ts --find 'isOutOfRangeCoreNumber(newRow[key], language)' --replace 'false' --test src/utils/excel.test.ts`.
- Form: `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find '!Number.isFinite(value) || ' --replace '' --test src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts`.
