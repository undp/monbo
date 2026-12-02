## Why

The reviews of EUDR-6 (#223) and EUDR-11 (#224) left four suggestions untaken, handed to
EUDR-13 (#205): the report writes a not-assessable layer's pixel size one way in its chip
and another way in its note and verdict sentence, and three comments describe behaviour
that changed. A report is audit evidence: the same number written two ways on one sheet
reads as two different facts.

## What Changes

- The farm sheet's sub-pixel row note and the verdict sentence format the pixel size with
  the same function as the layer's chip (`formatNumber(size, 0, language)`).
- Three comments are brought in line with the code: `layerCategories.ts` (why
  `classifyResult` can only be `ok` or `flagged` past the early returns),
  `useNoObservationsCountByMap.tsx` (the count is also null when every farm is not
  assessable) and `validationResults.ts` (`withoutFarm`, a missing comma).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: the not-assessable verdict and note write the pixel size with the
  chip's number format.

## Impact

`apps/web/src/utils/report/sections.tsx`, `apps/web/src/utils/report.test.tsx`, and
comments in `apps/web/src/utils/layerCategories.ts`,
`apps/web/src/hooks/useNoObservationsCountByMap.tsx` and
`apps/web/src/utils/validationResults.ts`. No API, contract or translation change.
