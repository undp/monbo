## Why

The upload readers copy the API's per-locale number rule (`apps/web/src/utils/fieldValues.ts:49-54`) and add an ambiguity rule that rejects `1.200`/`1,200` (`fieldValues.ts:56-63`, from #263, and the mixed-column case from #277). With the API now reading every text number with a decimal point (change `dot-decimal-numbers-api`), the readers must follow the same single rule. Today a core number in the wrong format (the reported `3.50` in Spanish) is not checked by the reader at all: it reaches `POST /farms/parse`, which answers 400, and the page shows only "No se pudieron procesar los datos de las parcelas" (`apps/web/src/api/farms.ts:23-25`). The reader should name the row, the field and the value instead.

## What Changes

- One text-number format in the web readers for every page language: a point for decimals, an optional comma between thousands (`1234.5`, `1,234.5`, `1.200` = 1.2, `1,200` = 1200).
- **BREAKING (behaviour):** the ambiguity rule and its messages are removed: `1.200` and `1,200` upload, read by the rule.
- The Excel reader (methods 1 and 3) and the geo-file reader (methods 2 and 3) check the production quantity and the area written as text: one that is not in the format is an error of its row or feature that names the field, the value and how to write it, and the source can't be uploaded. Custom `number` fields use the same message.
- `readCustomValue` stops taking the page language.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: the readers check text numbers with the decimal-point rule; the two ambiguity requirements are removed; the custom-number check stops depending on the page language.

## Non-goals

- The manual form and the template's example row: change `dot-decimal-numbers-manual-and-template`.
- Number display (tables, PDF, downloads).
- Surfacing `POST /farms/parse` 400 messages in the snackbar: with the readers checking the numbers, that path is no longer the way a number error reaches the user.

## Impact

- `apps/web/src/utils/fieldValues.ts`, `apps/web/src/utils/excel.ts`, `apps/web/src/utils/geoFile.ts`, the one `readCustomValue` call in `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`.
- `apps/web/src/locales/{es,en}/common.json`: `ambiguousNumber` keys replaced by `invalidNumber`.
- Tests beside those files.
