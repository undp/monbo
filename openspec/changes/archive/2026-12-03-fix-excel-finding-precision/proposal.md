## Why

The Excel export writes each layer's finding as a number in percent rounded to 4 decimals
(`findingPercentCell`, `apps/web/src/utils/layerCategories.ts:115-119`). With the 0 % deforestation
threshold (decision D3 of undp/monbo#192), any finding above 0 flags the farm, so a finding of
0.00004 % prints "Requiere verificación" next to a finding cell of `0`. The two cells contradict each
other in an export that is audit evidence. Finding 5 of the review of the integration PR #226.

## What Changes

- The Excel finding cell keeps the finding's precision: it drops only the floating-point noise of
  `1 − value` (12 significant digits) instead of rounding to 4 decimals, so a finding above 0 is
  never written as `0`.
- The `results-export` requirement stops saying "rounded to 4 decimals".

## Non-goals

- The finding text of the PDF report, the results table and the GeoJSON export (`findingText`,
  "< 0,01 %" style) is unchanged.
- The classification (which label a farm gets) is unchanged.
- No Excel number format is added: the cell stays a General number.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `results-export`: the Excel finding cell is the finding in percent without floating-point noise,
  instead of rounded to 4 decimals.

## Impact

- `apps/web/src/utils/layerCategories.ts` (`findingPercentCell`) and its test.
- No API, contract or `NEXT_PUBLIC_*` change.
