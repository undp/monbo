## Context

- Geo files: `toNumberIfMachineFormatted` (`apps/web/src/utils/geoFile.ts:162-164`) turns any text matching `/^-?\d+(\.\d+)?$/` into a number, the point always decimal, so `"1.200"` becomes 1.2. It runs on the production quantity and the area (`:300-301`) and on custom `number` fields before `readCustomValue` (`:268-272`). Text it leaves alone (`"1,200"`) goes to `POST /farms/parse`, which reads it in the page's locale (`apps/api/app/utils/numbers.py:14-24`): `"1,200"` is 1.2 in Spanish.
- Excel: text cells reach `POST /farms/parse` as written (`apps/web/src/utils/excel.ts:941-957` trims them), read in the page's locale: `"1.200"` is 1.2 in English, `"1,200"` is 1.2 in Spanish. A custom `number` text cell is checked by `readCustomValue` against `NUMBER_FORMATS` (`apps/web/src/utils/fieldValues.ts:51-54`, `:75-84`), which accepts both readings. Number cells arrive as numbers (`excel.ts:308-314`, `raw: true`).
- Errors block a source: `isUploadable` needs `sourceErrors(source)` empty (`apps/web/src/utils/uploadSources.ts:484-485`). Each reader collects per-row errors in `rowProblems` (`geoFile.ts:344-361`, `excel.ts:1070-1087`).

## Goals / Non-Goals

**Goals:** no text number with one separator and three digits after it reaches a farm in either reader; the same rule in both; every other number read as today.

**Non-Goals:** see the proposal.

## Decisions

### D1. One predicate in `fieldValues.ts`

```ts
// One separator, "." or ",", followed by exactly three digits, after one to three
// digits that don't start with 0: "1.200" is 1200 for some and 1.2 for others.
const AMBIGUOUS_NUMBER = /^-?[1-9]\d{0,2}[.,]\d{3}$/;
export const isAmbiguousNumber = (raw: unknown): boolean =>
  typeof raw === "string" && AMBIGUOUS_NUMBER.test(raw.trim().replace(/ /g, ""));
```

Spaces are removed as `readCustomValue` and the API do. A leading group of `0` (`"0.500"`) is not ambiguous: no one writes a thousands group after a 0. A leading group of four or more digits (`"1200.500"`) is not either: a thousands group has at most three.

Alternative rejected: only `.`. A comma has the same two readings (`"1,200"` is 1.2 in Spanish and 1200 in English), and geo files send it to the API in the page's locale.

### D2. `readCustomValue` returns `{ kind: "ambiguous" }`

`CustomValue` gains `| { kind: "ambiguous" }`. In the `number` branch, before the format test: `if (isAmbiguousNumber(raw)) return { kind: "ambiguous" };`. Both readers already call it, so custom fields get the rule in both. Existing callers that switch on `kind` must handle it (TypeScript flags an exhaustive switch; the `else` branches in `excel.ts:999-1008` and `geoFile.ts:284-292` would otherwise report it as "invalid").

### D3. Geo reader

- `toNumberIfMachineFormatted` doesn't convert an ambiguous value: `MACHINE_NUMBER.test(value) && !isAmbiguousNumber(value)`. It stays as text in the row, so nothing silently becomes 1.2.
- After the conversion of `productionQuantity` and `area`, `const ambiguousCore = AMBIGUOUS_CORE_COLUMNS.filter((key) => isAmbiguousNumber(row[key]));` with `AMBIGUOUS_CORE_COLUMNS = ["productionQuantity", "area"] as const`, exported from `fieldValues.ts` next to `isAmbiguousNumber`, each one an error `common:geoFile:ambiguousNumber` with `field: geoColumnName(key, fields, t, language)`, `value`, `feature: label`, `...AS_TEXT`.
- A custom field's `{ kind: "ambiguous" }` gives the same message with `field: field.label[fieldLanguage]`.
- The errors go into the feature's `errors`, after `dateErrors`.

### D4. Excel reader

In `loadExcelFileFarmsData`, per row, after the date normalization: the same `AMBIGUOUS_CORE_COLUMNS` check on `newRow`, each one `common:parseFileError:ambiguousNumber` with `field: columnHeader(key)`, `value`, `row: rowNumber`, `...AS_TEXT`, pushed to that row's `problems`. A custom field's `{ kind: "ambiguous" }` gives the same message with the field's label.

### D5. Messages

Two keys, in `es` and `en`, in the style of `invalidFieldValue` (`apps/web/src/locales/es/common.json:91` and `:116`):
- `common:parseFileError:ambiguousNumber`, e.g. es: «"{{value}}" en «{{field}}», fila {{row}}, puede leerse como mil o como decimal. Escríbelo sin separador de miles (1200).»
- `common:geoFile:ambiguousNumber`, the same with `{{feature}}`.

The coder may adjust the wording; the message names the field, the value and the row or feature, and asks to write the number without a thousands separator.

## API contract / Data shape / Cross-stack wiring

N/A: no route or contract change. An ambiguous value never reaches `POST /farms/parse` because its source can't be uploaded.

## Signal tracing

`{ kind: "ambiguous" }` is a new value of `CustomValue`:
- **Emitter:** `readCustomValue` (`fieldValues.ts`).
- **Consumer:** the custom-field loops of `excel.ts` and `geoFile.ts`, which turn it into the ambiguous-number message instead of "invalid".
- **State change:** the row gets an error, so `isUploadable` is false for its source.
- **External record:** the error message in the upload list and in the source's errors.

## Hazards (Step 2b)

- `apps/web/src/utils/geoFile.ts`: the comment at `:159-161` explains why plain decimals are numbers in any language; the change must keep `"1200.5"` → 1200.5 in Spanish (spec "A geo file's farms read their data from fixed attribute names"). #211 added the date checks next to it; #258 the custom fields.
- `apps/web/src/utils/excel.ts`: a missing required column must stay one file error and not one per row (#256); the new check only reads cells that exist. Row numbers are `index + 4`.
- `apps/web/src/utils/fieldValues.ts`: must stay aligned with the API's `parse_float_string` for what it accepts (`:49-50` comment); the new branch only rejects, it never accepts something the API rejects.
- Locale files: `src/locales/locales.test.ts` fails on a key in one locale only.
- Test files: none known.

## Risks / Trade-offs

- A Spanish user who writes `1.200` as text in an Excel (correct Spanish notation) now gets an error. It costs one edit; reading it wrong in English costs a wrong report. Number cells, the usual case, are not affected.
- A three-decimal value (`1.250` meaning 1.25 t) also gets the error; the message asks to write it unambiguously.

## Migration Plan

None.
