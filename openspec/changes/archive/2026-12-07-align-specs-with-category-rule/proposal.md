## Why

`simplify-territorial-results-summary` and `category-ok-over-no-data` (both archived 2026-12-07)
removed the territorial summary cards and changed how a farm's class in a category is built: `ok`
wins over a layer without data. Several living requirements still describe the old behaviour, and
the PDF's methodology page still says that a result without data never counts as without
observations, without saying how a category takes its result from its layers.

## What Changes

- `category-report`: "The report marks a farm smaller than a pixel as not assessable" reads
  "No evaluable" on a category card only when every layer is `unknown` and all of them are not
  assessable; a finer `ok` layer gives the category its `ok` label. "Generic methodology page"
  states how a category takes its result from its layers.
- `territorial-analysis`: **REMOVED** "The summary cards explain 'sin dato'" (the cards no longer exist).
- `result-classification`: "A farm smaller than one pixel is not assessable" and "Stage 2 shows a
  not-assessable result" stop naming the category summaries and the footer counts.
- `methodology-documentation`: the categories section states the category rule.
- Web: `reportGeneration:methodology.noDataText` (es, en) states the rule, with a test on the PDF;
  the `/documentation` categories text (es, en) is aligned.

## Capabilities

### Modified Capabilities

- `category-report`, `territorial-analysis`, `result-classification`, `methodology-documentation`

## Impact

- `apps/web/src/locales/{es,en}/reportGeneration.json`, `apps/web/src/content/documentation/{es,en}/categories.md`,
  `apps/web/src/utils/report.test.tsx`.
- No API, contract or numeric change.
