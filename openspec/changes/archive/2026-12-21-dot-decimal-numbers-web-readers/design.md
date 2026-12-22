## Context

- `NUMBER_FORMATS` (`apps/web/src/utils/fieldValues.ts:49-54`) mirrors the API's two regexes; `readCustomValue(raw, type, language)` (`fieldValues.ts:73-95`) picks one by language and returns `{ kind: "ambiguous" }` first when `isAmbiguousNumber` (`fieldValues.ts:56-60`) matches.
- `AMBIGUOUS_CORE_COLUMNS = ["productionQuantity", "area"]` (`fieldValues.ts:62-63`) is the only check the readers make on core numbers: the Excel reader (`apps/web/src/utils/excel.ts:1037-1046`) and the geo reader (`apps/web/src/utils/geoFile.ts:340-350`) emit `ambiguousNumber`; a text core number in any other wrong format passes through to the API.
- Custom fields: the Excel reader handles `ambiguous` and `invalid` kinds (`excel.ts:1050-1080`), the geo reader too (`geoFile.ts:278-311`).
- `toNumberIfMachineFormatted` (`geoFile.ts:164-172`) turns plain decimals into numbers "because /farms/parse would read 1200.5 as 12005 in Spanish", skipping ambiguous ones; it is applied to core numbers (`geoFile.ts:319-320`) and custom numbers (`geoFile.ts:279`).
- Messages: `common:parseFileError:ambiguousNumber` and `common:geoFile:ambiguousNumber` (`apps/web/src/locales/es/common.json:103,129`, same lines in `en`).
- `readCustomValue` is also called by the manual form (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:393`).

## Decisions

1. **One regex.** `fieldValues.ts` exports `NUMBER_FORMAT = /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/` (identical to `apps/api/app/utils/numbers.py`'s `NUMBER_FORMAT`; the comment says to keep them equal) and `isTextNumber(raw: unknown): boolean` = `typeof raw === "string" && NUMBER_FORMAT.test(raw.trim().replace(/ /g, ""))`.
2. **Remove the ambiguity rule**: `isAmbiguousNumber`, `AMBIGUOUS_NUMBER`, the `ambiguous` kind of `CustomValue`, both `ambiguousNumber` i18n keys and every branch that used them.
3. **Core numbers are checked.** `AMBIGUOUS_CORE_COLUMNS` becomes `CORE_NUMBER_COLUMNS` (same members). A core value is invalid when it is a string, non-blank once trimmed, and `!isTextNumber`. Number cells, empty values and the geo reader's `0` handling are unchanged. The Excel reader pushes `common:parseFileError:invalidNumber` with `field: columnHeader(key)`, `value: echoFieldValue(...)`, `row`; the geo reader pushes `common:geoFile:invalidNumber` with the field label it already builds (`` `${column.geoFile} / ${column.shapefile}` ``), `value`, `feature`. Both with `...AS_TEXT`, where the ambiguous checks were.
4. **Custom numbers.** `readCustomValue(raw, type)` (no language): for `number`, a finite JS number → value; a string with `isTextNumber` → `{ kind: "value", value: text }` (trimmed, sent as text, the API parses it); anything else → `invalid`. Both readers report an invalid custom `number` with `invalidNumber` (label as field); other types keep `invalidFieldValue`.
5. **Geo plain decimals.** `toNumberIfMachineFormatted` keeps converting `MACHINE_NUMBER` text to a number but drops the `!isAmbiguousNumber(value)` condition; its comment says geo files hold machine-written numbers and the conversion keeps them numeric in the row.
6. **Messages** (both locales, same placeholders):
   - es `parseFileError.invalidNumber`: `«{{field}}» ({{value}}) en la fila {{row}} no es un número válido. Escribe los decimales con punto y, si quieres, separa los miles con coma (1,234.5).`
   - en: `"{{field}}" ({{value}}) in row {{row}} is not a valid number. Write decimals with a point and, optionally, separate thousands with a comma (1,234.5).`
   - es `geoFile.invalidNumber`: `«{{field}}» ({{value}}) en el {{feature}} no es un número válido. Escribe los decimales con punto y, si quieres, separa los miles con coma (1,234.5).`
   - en: `“{{field}}” ({{value}}) in {{feature}} is not a valid number. Write decimals with a point and, optionally, separate thousands with a comma (1,234.5).`

### Rejected alternatives

- **Show the API's 400 `detail` in the snackbar**: English-only text in a Spanish page (CLAUDE.md: all user-facing text through i18next), and no row. The reader check gives an i18n message per row.
- **Keep the ambiguity rule**: rejected by the user (one rule, no exceptions).

## API contract / data shape / cross-stack wiring

N/A: no route or model changes here. The readers keep sending text numbers as text and number cells as numbers; the API (previous change) parses them with the same rule.

## Hazards (per touched file)

- `apps/web/src/utils/fieldValues.ts`: its regex must stay equal to the API's or a value passes one side and fails the other (comment at `fieldValues.ts:49-50`).
- `apps/web/src/utils/excel.ts`: the example row is dropped by position (#275); errors must stay per row with the row number shown to users; a missing required column is reported once, not per row (`farm-upload` "The Excel reader follows the country's fields").
- `apps/web/src/utils/geoFile.ts`: mixed GeoJSON columns arrive as text from GDAL (#277, `apps/api/tests/modules/farms/test_geo_import.py:392-401`): `1.234` becomes `"1.234"`, now read as 1.234, which is what the file meant.
- `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`: only the `readCustomValue` call changes here; the rest is the next change.
- `apps/web/src/locales/{es,en}/common.json`: translation parity test (`src/locales/locales.test.ts`) fails on a key in one locale only.

## Risks / Trade-offs

- `1.200` meaning 1200 uploads as 1.2 without warning (accepted by the user).

## Signal tracing

N/A: the new `invalidNumber` row error reuses the existing row-problem path (`RowProblems`) that already blocks the upload; no new state or marker.
