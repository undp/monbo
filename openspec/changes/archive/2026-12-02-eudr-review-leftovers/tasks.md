## 1. One number format for the pixel size

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx

- [x] 1.1 Fix tripwire first: in `report.test.tsx`, block "a farm smaller than one pixel", add a case with a temporal layer of `pixelSize: 10000` and a 67 074,88 m² polygon farm with value `0`, in Spanish. Assert, anchored to the verdict block and the layer row, "No evaluable a 10.000 m en", "(10.000 × 10.000 m)" and the chip "NO EVALUABLE A 10.000 M". Run it: it must be red before 1.2 (the note and sentence print "10000"). If the locale writes 10000 without a separator, pick the smallest size whose Spanish format differs from its raw digits and say so in the test name.
- [x] 1.2 In `sections.tsx`, format `result.notAssessableAt` in the row note and each group's `size` in `verdictSentence` with `formatNumber(size, 0, language)`; pass `language` to `verdictSentence` from `PlotVerdictCard` (and its caller). Mutant after the fix: `--find "size: formatNumber(size, 0, language)," --replace "size,"` in `sections.tsx` → 1.1 red.

## 2. Comments that match the code

Files: apps/web/src/utils/layerCategories.ts, apps/web/src/hooks/useNoObservationsCountByMap.tsx, apps/web/src/utils/validationResults.ts

- [x] 2.1 `layerCategories.ts:76`: say that `classifyResult` returns `unknown` only for a null value or a not-assessable farm, both handled above. Done by reading.
- [x] 2.2 `useNoObservationsCountByMap.tsx` JSDoc: the count is also null when every farm of the layer is not assessable (or check the code and describe what it does). Done by reading against the hook's body.
- [x] 2.3 `validationResults.ts:103`: "its result, its country alert and every inconsistency…", and reflow the comment to the file's width. Done by reading.

## 3. Checks

Files: apps/web/src/utils/report.test.tsx

- [x] 3.1 From `apps/web`: `pnpm exec vitest run src/utils/report.test.tsx`, `pnpm exec tsc --noEmit`, `pnpm run lint` pass.
