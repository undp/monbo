## Why

After `refuse-out-of-range-farm-numbers`, the API refuses a zero-led group of thousands (`"0.500"` in Spanish) and a negative or non-finite area or production quantity. The web readers still list such a row as «Cargada», so the user only learns about it when validating, from the notice. The upload flow marks every other number problem in its row before validating (`apps/web/src/utils/excel.ts:1091-1106`, `apps/web/src/utils/geoFile.ts:348-364`), and the manual form accepts an infinite value, because `positiveNumber` only checks `value <= 0` (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:337-346`).

## What Changes

- The web copy of the grammar (`NUMBER_FORMATS`, `apps/web/src/utils/fieldValues.ts:51-54`) forbids a zero-led first group of thousands, like the API. The existing "not a valid number" row error then covers `"0.500"` (es) and `"0,500"` (en), with the locale hint.
- A negative or non-finite production quantity or area is an error of its row in the Excel reader and of its feature in a geo file: «"{{field}}" ({{value}}) en la fila {{row}} debe ser un número positivo y finito.» A source with it is not uploadable.
- The manual form refuses a non-finite value with the same message as zero or a negative: «Debe ser un número positivo y finito» / "Must be a positive, finite number" (replacing «Debe ser mayor que 0» / "Must be greater than 0").

## Capabilities

### New Capabilities

### Modified Capabilities

- `farm-upload`: out-of-range core numbers are errors of their row or feature; a zero-led group of thousands is a format error.
- `manual-farm-entry`: the form refuses a non-finite production quantity or area, and its message says "positive and finite".

## Impact

- Web only: `apps/web/src/utils/fieldValues.ts`, `apps/web/src/utils/excel.ts`, `apps/web/src/utils/geoFile.ts`, `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`, their tests, and `apps/web/src/locales/{es,en}/{common,manualFarm}.json`. No API or contract change.
