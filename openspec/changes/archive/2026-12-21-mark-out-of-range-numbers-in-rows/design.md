## Context

- `NUMBER_FORMATS` (`apps/web/src/utils/fieldValues.ts:51-54`) mirrors the API's and says so (`fieldValues.ts:49-50`). `isTextNumber`, `parseTextNumber` (`fieldValues.ts:59-73`), `isAmbiguousNumber` (`fieldValues.ts:76-79`, `AMBIGUOUS_NUMBER` already requires a first digit `1-9`) and `isInvalidCoreNumber` (`fieldValues.ts:85-89`, for strings only) build on it; `CORE_NUMBER_COLUMNS` is `["productionQuantity", "area"]` (`fieldValues.ts:82`).
- The Excel reader marks each core number with `ambiguousNumber` or `invalidNumber` (`apps/web/src/utils/excel.ts:1091-1106`, keys `common:parseFileError:*`); the geo reader does the same with `common:geoFile:*` (`apps/web/src/utils/geoFile.ts:348-364`). A geo file's plain decimals become numbers first (`toNumberIfMachineFormatted`, `geoFile.ts:165-175`), so a negative geo attribute arrives as a number; an Excel number cell also arrives as a number.
- The manual form's `positiveNumber` (`ManualFarmModalForm.ts:337-346`) sets `"number"` when the text can't be read and `"positive"` when `value <= 0`; `Infinity` passes. The `"positive"` text is «Debe ser mayor que 0» / "Must be greater than 0" (`apps/web/src/locales/es/manualFarm.json:111`, `en/manualFarm.json:111`).

## Goals / Non-Goals

**Goals:** the row (or the form field) shows the problem before validating, for the cases the API now refuses.

**Non-Goals:** custom `number` fields (`readCustomValue`, `fieldValues.ts:99-120`) keep their rules; the admin's own `"positive"` text (`locales/*/admin.json:446`); the API (previous change).

## Decisions

1. **Grammar.** Same edit as the API: the grouped alternative starts with `[1-9]\d{0,2}`. No new row message: `"0.500"` (es) is not ambiguous (`AMBIGUOUS_NUMBER` needs `[1-9]`) and now not in the es format, so it gets `invalidNumber` with the comma hint, as the user chose.
2. **`isOutOfRangeCoreNumber(raw, language)`** in `fieldValues.ts`: for a number, `!Number.isFinite(raw) || raw < 0`; for a string, the value of `parseTextNumber(raw, language)` when it is not null, by the same test; anything else is false. Checked after the ambiguous and invalid tests, so each cell gets one message.
3. **Row texts.** New keys `common:parseFileError:outOfRangeNumber` and `common:geoFile:outOfRangeNumber`, with the placeholders of their `invalidNumber` siblings: es ««{{field}}» ({{value}}) en la fila {{row}} debe ser un número positivo y finito.» / ««{{field}}» ({{value}}) en el {{feature}} debe ser un número positivo y finito.»; en "\"{{field}}\" ({{value}}) in row {{row}} must be a positive, finite number." / "“{{field}}” ({{value}}) in {{feature}} must be a positive, finite number." Copy the quote style of each sibling key.
4. **Manual form.** `positiveNumber` sets `"positive"` when `!Number.isFinite(value) || value <= 0`. The `"positive"` text becomes «Debe ser un número positivo y finito» / "Must be a positive, finite number". The form keeps refusing 0, as today.
5. Rejected: a separate `"finite"` form error (two messages for one rule) and flagging only in the API (the user chose the row).

API contract, data shape: N/A, web only. Cross-stack wiring: the grammar copy must equal `apps/api/app/utils/numbers.py` after the previous change.

## Hazards

- `apps/web/src/utils/fieldValues.ts`: "keep them the same" as the API (`fieldValues.ts:49-50`); the template fixtures (`src/test/fixtures/upload-templates/`) show «48,5» and «5,57», unaffected by the grammar.
- `apps/web/src/utils/excel.ts`: the example row is dropped by position and repeated IDs are marked (#275); the number check must stay per data row, after the example row is gone.
- `apps/web/src/utils/geoFile.ts`: mixed GeoJSON columns keep their text (#277); a machine number is converted before the check, so negative geo numbers arrive as numbers.
- `ManualFarmModalForm.ts`: the area check applies only to points (`ManualFarmModalForm.ts:348`).
- Locales: parity test (`src/locales/locales.test.ts`).

## Risks / Trade-offs

An Excel area of `-0` reads as `-0 < 0` false, so it is accepted as 0: harmless (default point area).

Signal tracing: N/A, the row error is an existing signal (`sourceErrors` → `rowState` "error" → «Con error»); only its texts grow.
