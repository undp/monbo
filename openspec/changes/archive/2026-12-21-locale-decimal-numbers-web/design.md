## Context

Before this PR (`b9cf55e6`), `apps/web/src/utils/fieldValues.ts` had `NUMBER_FORMATS: Record<"es" | "en", RegExp>` (the API's two regexes), `isAmbiguousNumber` (`/^-?[1-9]\d{0,2}[.,]\d{3}$/` after trimming and removing spaces), `AMBIGUOUS_CORE_COLUMNS = ["productionQuantity", "area"]`, and `readCustomValue(raw, type, language)` returning `{ kind: "ambiguous" }` for an ambiguous text. `excel.ts` and `geoFile.ts` reported `parseFileError.ambiguousNumber` / `geoFile.ambiguousNumber` for core and custom numbers, and `invalidFieldValue` for an invalid custom number; a core number in the wrong format (the reported `3.50` in Spanish) was not checked and reached the API. `ManualFarmModalForm.ts` had `parseLocaleNumber(value, language)`, `formatLocaleNumber`, and `rowToValues(row, language)`. `git show b9cf55e6:<path>` gives each file as it was; `git diff b9cf55e6 HEAD -- <path>` shows what batch 1 changed.

Batch 1 kept two things worth keeping: the `invalidNumber` keys with a value and a hint (`parseFileError.invalidNumber`, `geoFile.invalidNumber`), and the reader check of core numbers (`CORE_NUMBER_COLUMNS`, `isInvalidCoreNumber`). This change keeps both and makes them follow the page language.

## Decisions

1. **`fieldValues.ts`**:
   - restore `NUMBER_FORMATS` (both regexes, identical to `NUMBER_FORMATS` in `apps/api/app/utils/numbers.py` after `locale-decimal-numbers-api`), `isAmbiguousNumber`, `AMBIGUOUS_CORE_COLUMNS` and the `ambiguous` kind of `CustomValue`, as at `b9cf55e6`;
   - `readCustomValue(raw, type, language)`, as at `b9cf55e6`;
   - `isTextNumber(raw, language)`: a string that matches `NUMBER_FORMATS[language === "es" ? "es" : "en"]` once trimmed and without spaces;
   - `parseTextNumber(raw, language)`: the number, or `null` (es: remove `.`, `,` → `.`; en: remove `,`);
   - `isInvalidCoreNumber(raw, language)`: a non-blank string that is neither ambiguous nor `isTextNumber(raw, language)`. Keep `CORE_NUMBER_COLUMNS` (or reuse `AMBIGUOUS_CORE_COLUMNS`; one constant, not two with the same content).
   - Remove `NUMBER_FORMAT` (the single dot-decimal regex).
2. **Readers.** `excel.ts` and `geoFile.ts`: for each core number column, an ambiguous value gives `ambiguousNumber` (as at `b9cf55e6`), otherwise an invalid one gives `invalidNumber`. A custom number: `ambiguous` → `ambiguousNumber`; `invalid` → `invalidNumber` (as batch 1 did). `geoFile.ts`'s `toNumberIfMachineFormatted` again excludes ambiguous values (`MACHINE_NUMBER.test(value) && !isAmbiguousNumber(value)`), with the `b9cf55e6` comment adapted.
3. **Texts** (`locales/{es,en}/common.json`); placeholders unchanged:
   - restore `parseFileError.ambiguousNumber` and `geoFile.ambiguousNumber` with their `b9cf55e6` texts;
   - `parseFileError.invalidNumber` es: `«{{field}}» ({{value}}) en la fila {{row}} no es un número válido: en español los decimales se escriben con coma y, si quieres, los miles con punto (1.234,5).`; en: `“{{field}}” ({{value}}) in row {{row}} is not a valid number: in English, decimals are written with a point and, optionally, thousands with a comma (1,234.5).`
   - `geoFile.invalidNumber`: the same with `en el {{feature}}` / `in {{feature}}` instead of the row;
   - `uploadTemplate` examples es: `productionQuantity` `Decimales con coma\n48,5`, `area` `Decimales con coma\n5,57`; `hints.number` es `Número (decimales con coma: 1,5)`. English unchanged (`Decimal point\n48.5`, `Decimal point\n5.57`, `Number (decimal point: 1.5)`).
4. **Manual form** (`ManualFarmModalForm.ts`): restore `parseLocaleNumber(value, language)` (or call `parseTextNumber`; one parser, not two), `formatLocaleNumber`, `rowToValues(row, language)` and the custom-number branch of `validateManualFarm` (`ambiguous` typed in the page's locale reads with the page's parser), as at `b9cf55e6`. Remove `parseFormNumber` and the lone-comma rule. `ManualFarmModal.tsx`: the point's area and a listed row's text area read with the page's parser and `language`. `locales/{es,en}/manualFarm.json` `fieldErrors.number`: es `Escribe los decimales con coma, por ejemplo 1200,5`, en `Write decimals with a point, e.g. 1200.5`.
5. **Fixtures.** The template fixtures must equal what `utils/uploadTemplate.ts` generates (`uploadTemplate.test.ts`); regenerate the changed ones the way commit `e7db8f58` did. Rerun `uv run --directory apps/api python -I ../web/scripts/generate-upload-examples.py` from the repo root for the example fixtures (keep this PR's fix to that script). Only files whose content changes go in the commit.

### Rejected alternatives

- **Keep batch 1's dot rule in the readers and only localize the examples**: the user asked for one rule per language.
- **Drop the ambiguity check**: in Spanish `1.200` is 1200 for the API but 1.2 for many users; the check was there for that reason and comes back.

## Hazards (per touched file)

- `apps/web/src/utils/fieldValues.ts`: `NUMBER_FORMATS` must stay identical to the API's (`apps/api/app/utils/numbers.py`), or a value the reader accepts is the API's 400.
- `apps/web/src/utils/geoFile.ts`: GDAL turns a mixed column's numbers into text (farm-upload "A geo file's mixed column keeps the ambiguity check"); a plain decimal `1200.5` stays a number in both languages, and an ambiguous one stays text.
- `apps/web/src/utils/excel.ts`: the example row (row 3) is dropped by position, so its `48,5` never reaches the checks.
- `ManualFarmModal.tsx`: the listed row's area is read only to size the preview circle; a `null` falls back to the default 4 ha.
- Fixtures are binary: confirm with `git status` that only the expected `.xlsx` files changed.
- `locales/{es,en}/*.json`: parity test (`src/locales/locales.test.ts`).
- `i18n.test.ts > does not escape a slash in an interpolated value` fails locally on this machine before any change (stale `node_modules`); CI is the reference.

## Signal tracing

- **Emitter:** the reader's row/feature error, and the form's field error.
- **Consumer:** the upload list's error icon and message; the source can't be uploaded.
- **State change:** none beyond today's (rows with errors aren't uploadable).
- **External record:** none.
