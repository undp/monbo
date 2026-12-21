# Tasks — dot-decimal-numbers-web-readers

Requires `dot-decimal-numbers-api` already applied (same batch, earlier commit). Run commands from `apps/web`. Groups 1 and 2 write disjoint files; group 3 edits the files of group 2's tests only through the readers they test.

## 1. Fix tripwires in the readers (write first, observe red)
Files: apps/web/src/utils/excel.test.ts, apps/web/src/utils/geoFile.test.ts

- [x] 1.1 `src/utils/excel.test.ts` (build the workbook as the file's existing reader tests do; page in Spanish). **Fix tripwires**, each observed red with `pnpm exec vitest run src/utils/excel.test.ts` on the pre-change tree:
  - text `"3,50"` in the area of a point row → that row's problems contain the `invalidNumber` message naming "Superficie [hectáreas]", `3,50` and the row (pre-change: no problem);
  - text `"1.200"` in "Cantidad producción" → no problem and the row carries `"1.200"` (pre-change: `ambiguousNumber`);
  - text `"3.50"` in the area → no problem (the reported file; regression guard pre-change, keep it).
- [x] 1.2 `src/utils/geoFile.test.ts` (as the file's existing feature tests do). **Fix tripwires**, observed red pre-change:
  - `"productionQuantity": "1.200"` → no problem (pre-change: `ambiguousNumber`);
  - `"productionQuantity": "1,5"` → the feature's problems contain `invalidNumber` naming the quantity and `1,5` (pre-change: none);
  - custom `number` field `peso` with `"2,5"` → `invalidNumber` with the field's label and no `peso` in `attributes` (pre-change: no error in `es`, `invalidFieldValue` in `en`).

## 2. One rule in the readers
Files: apps/web/src/utils/fieldValues.ts, apps/web/src/utils/excel.ts, apps/web/src/utils/geoFile.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 `fieldValues.ts` per design.md Decisions 1, 2 and 4: `NUMBER_FORMAT`, `isTextNumber`, `CORE_NUMBER_COLUMNS`; remove `NUMBER_FORMATS`, `AMBIGUOUS_NUMBER`, `isAmbiguousNumber`, `AMBIGUOUS_CORE_COLUMNS` and the `ambiguous` kind; `readCustomValue(raw, type)` without `language`.
- [x] 2.2 `excel.ts`: replace the ambiguous core check (`excel.ts:1037-1046`) with the invalid core-number check (Decision 3); drop the `ambiguous` branch of custom values; an `invalid` custom `number` uses `invalidNumber`; update imports and the `readCustomValue` call.
- [x] 2.3 `geoFile.ts`: same for features (`geoFile.ts:278-311`, `340-350`); `toNumberIfMachineFormatted` per Decision 5, with its comment rewritten.
- [x] 2.4 `ManualFarmModalForm.ts:393`: call `readCustomValue(typed, field.type)` and delete the `ambiguous` branch (`ManualFarmModalForm.ts:403-405`); nothing else in this file (the form's number reading is the next change).
- [x] 2.5 `locales/{es,en}/common.json`: remove `parseFileError.ambiguousNumber` and `geoFile.ambiguousNumber`; add `parseFileError.invalidNumber` and `geoFile.invalidNumber` with Decision 6's texts.

## 3. Unit tests of the rule and the cleanup
Files: apps/web/src/utils/fieldValues.test.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/utils/geoFileJoin.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts

- [x] 3.1 `fieldValues.test.ts`: replace the `isAmbiguousNumber` suite with an `isTextNumber` suite (**regression guards**): true for `"3.50"`, `"1,234.5"`, `"1.200"`, `"1,200"`, `"-2.5"`, `" 1 234.5 "`; false for `"3,50"`, `"1.234,5"`, `"1,23"`, `"abc"`, `""`, `3.5` (not a string). Rewrite the `readCustomValue` number cases without the language argument: `"1,234.5"` → `{kind: "value", value: "1,234.5"}`, `"1.200"` → value, `"1.234,5"` → `invalid`, `1200` → value 1200, `Infinity` → invalid. Mutants (post-change `src/utils/fieldValues.ts`), each red:
  - `--find '(,\d{3})*' --replace '(,\d{2,3})*'`;
  - `--find '.replace(/ /g, "")' --replace ''`.
- [x] 3.2 `grep -rn "ambiguous" src` must return nothing outside archived specs; fix any remaining test (`uploadSources.test.ts`, `geoFileJoin.test.ts`, `ManualFarmModalForm.test.ts` or others the grep finds) to the new rule, never by deleting a scenario without replacing it with its decimal-point equivalent.

## 4. Verify
Files: (none written)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (includes `src/locales/locales.test.ts` parity). All green.
- [x] 4.2 Run each mutant of 3.1 with `falsify.mjs` and record that it turns its test red.
