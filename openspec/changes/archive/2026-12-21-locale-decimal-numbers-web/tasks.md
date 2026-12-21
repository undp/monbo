# Tasks — locale-decimal-numbers-web

Run commands from `apps/web` unless noted. Group 1 is written first; groups 2–4 write disjoint files.

## 1. Fix tripwires (write first, observe red on the current tree)
Files: apps/web/src/utils/fieldValues.test.ts, apps/web/src/utils/uploadFieldsReader.test.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/utils/uploadTemplate.test.ts

- [x] 1.1 `fieldValues.test.ts`: **fix tripwires** for `readCustomValue(raw, "number", language)`: es `"3,50"` → value, es `"3.50"` → invalid, en `"3,50"` → invalid, `"1.200"` and `"1,200"` → ambiguous in both; `isInvalidCoreNumber("3.50", "es")` true, `("3,50", "es")` false, `("1.200", "es")` false (ambiguous, reported apart), `("", "es")` false; `parseTextNumber("1.234,5", "es")` 1234.5, `("1,234.5", "en")` 1234.5, `("3.50", "es")` null. Replace the batch-1 dot-only cases.
- [x] 1.2 `uploadFieldsReader.test.ts` (Excel through `loadExcelFileFarmsData`): **fix tripwires**: Spanish page, row 5 area text `"3.50"` → one error equal to the Spanish `parseFileError.invalidNumber` text with the column header, `3.50` and row 5 (asserts the "en español los decimales se escriben con coma" hint); Spanish `"3,50"` → no error and area `"3,50"` sent; English `"3,50"` → error with the English hint; English `"1.200"` in production quantity → `ambiguousNumber`; CO custom `peso` `"1.234,5"` in English → `invalidNumber` naming the label. Replace the batch-1 dot-only tripwires.
- [x] 1.3 `geoFile.test.ts`: **fix tripwires**: `CANTIDAD` `"1,200"` in Spanish → `geoFile.ambiguousNumber` (farm-upload "A comma in a Shapefile"); `peso` `"2,5"` in English → `geoFile.invalidNumber`; `"productionQuantity": "1200.5"` → 1200.5 in both languages; the mixed-column `"1.200"` case of "The review's file 07" → ambiguous error. Restore the `b9cf55e6` ambiguity tests that batch 1 rewrote.
- [x] 1.4 `ManualFarmModalForm.test.ts` / `ManualFarmModal.test.tsx`: **fix tripwires** per manual-farm-entry "The form reads numbers in the page language": Spanish `3,5` area → 3.5; Spanish `3.5` quantity → field error equal to «Escribe los decimales con coma, por ejemplo 1200,5»; English `1,234.5` → 1234.5; editing a listed point with area 2.5 in Spanish shows `2,5`. Remove the lone-comma cases.
- [x] 1.5 `uploadTemplate.test.ts`: **fix tripwire**: the Spanish template's row 3 has `Decimales con coma\n48,5` and `Decimales con coma\n5,57`, a custom number's hint is `Número (decimales con coma: 1,5)`; the English keeps `Decimal point\n48.5`.
- [x] 1.6 Mutants (post-change tree), each red: `--find '"es" ? "es" : "en"' --replace '"en" ? "es" : "en"'` in `src/utils/fieldValues.ts` (adapt to the exact restored expression) → 1.1/1.2 red; `--find 'isInvalidCoreNumber(' --replace '(() => false)(' ` in `src/utils/excel.ts` → the reported-Excel tripwire red.

## 2. Number rule and readers
Files: apps/web/src/utils/fieldValues.ts, apps/web/src/utils/excel.ts, apps/web/src/utils/geoFile.ts

- [x] 2.1 `fieldValues.ts`: Decision 1.
- [x] 2.2 `excel.ts` and `geoFile.ts`: Decision 2.

## 3. Texts and template
Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json, apps/web/src/test/fixtures/upload-templates/*, apps/web/src/test/fixtures/upload-examples/**

- [x] 3.1 `common.json` es/en: Decision 3. `manualFarm.json` es/en: Decision 4's `fieldErrors.number`.
- [x] 3.2 Regenerate the fixtures (Decision 5); `git status` shows only the expected `.xlsx` files.

## 4. Manual form
Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx

- [x] 4.1 Decision 4.

## 5. Verify
Files: (none written)

- [x] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (the known local `i18n.test.ts` slash failure is pre-existing; report it, don't fix it here). `grep -rn "NUMBER_FORMAT\b\|parseFormNumber" src` is empty.
- [x] 5.2 Run the mutants of 1.6 with `falsify.mjs` and record them red.
