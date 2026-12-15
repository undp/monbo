## Why

Today a farm with no finding in any layer of a category is "Sin dato" in that category whenever
one of those layers has no result for it. With IDEAM, which only covers Colombia, that turns farms
that GFW and TMF both read as free of deforestation into "Sin dato" in the PDF report (EUDR
acceptance farms F05 and F06). In the client meeting (2026-12-07) the product owner decided that a
category's verdict should come from the layers that did answer: a layer without data must not hide
the "ok" of the others. A farm is "Sin dato" in a category only when none of its layers has a
result.

## What Changes

- **BREAKING (meaning of a result):** a farm's class in a category becomes:
  - `flagged` when any layer flags it;
  - otherwise `ok` when at least one layer is `ok`;
  - otherwise `unknown`.

  Before, any `unknown` layer made it `unknown`.
- A not-assessable layer (a farm smaller than one pixel) is `unknown` like any layer without a
  result, so it no longer hides an `ok` on a finer layer. A category card reads "No evaluable"
  only when every layer is `unknown` and all of them are not assessable. That last part is
  unchanged.
- The rule changes in one place, `classifyFarmInCategory`. The places that use it change with it:
  - the PDF farm sheet's category card and its "N de M categorías sin observaciones" line;
  - the report page's farm-list category icons.
- The EUDR acceptance expectations change for F05 and F06 with GFW, TMF and IDEAM: "Sin dato"
  becomes "Sin pérdida detectada". F07 and F09 stay "Sin dato", and the GFW + TMF case is
  unchanged.
- Per-layer results, ratios, thresholds, the stage 2 table and its counters, and the exports do not
  change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `result-classification`: "A farm's class in a category" now lets `ok` win over `unknown`. This is
  the requirement added by `simplify-territorial-results-summary`, which must be archived first.
- `category-report`: a farm sheet's category class follows the new rule.
- `report-generation`: a polygon row's category icon follows the new rule.
- `eudr-acceptance`: F05's and F06's Deforestación card reads "Sin pérdida detectada" with GFW, TMF
  and IDEAM.

## Impact

- Web only: `utils/layerResults.ts` (`classifyFarmInCategory`), and through it
  `utils/farmCategoryResults.ts`, `utils/report/sections.tsx` and `ReportFarmList.tsx`.
- Tests whose meaning changes on purpose:
  - `utils/reportAcceptance.test.tsx`: F05 and F06 with all layers;
  - `utils/report.test.tsx`: a finer `ok` layer next to a coarse not-assessable one;
  - `utils/layerResults.test.ts` and `utils/farmCategoryResults.test.ts`.
- No API, contract, ratio, numeric-baseline or regression-fixture change. `expected_results.json`
  and `regressionResults.json` are untouched. `apps/api/tests/regression/test_acceptance.py`
  asserts per-layer ratios only, so it is unaffected.
- `docs/onboarding.md:107` states the old rule. The `documenter` updates it in the same PR.
- The PR must state that the change in meaning is intended, as `CLAUDE.md` § Testing requires for
  the EUDR acceptance cases.
