## Context

`findingPercentCell` (`apps/web/src/utils/layerCategories.ts:111-119`) writes a layer's finding in
the Excel export as `Math.round(finding * 1e6) / 1e4`: percent, rounded to 4 decimals. The rounding
exists to drop the floating-point noise of `1 − value` (`1 − 0.82` is `0.18000000000000005`, tested
at `apps/web/src/utils/layerCategories.test.ts:153-154`). The label next to it comes from
`isAboveThreshold` (`apps/web/src/utils/layerResults.ts:40-53`), which flags any finding that beats
the threshold by more than a few ULPs: with the 0 % deforestation threshold of D3, every finding
above 0 is flagged. A finding below 0.00005 % (a ratio below 5·10⁻⁷) is therefore flagged and
written as `0`. Such slivers are real: the analysis counts every pixel the farm touches
(`all_touched=True`) by its part inside the farm, so a pixel that barely touches the farm adds a
tiny positive area.

The workbook writes the cell with no number format (`apps/web/src/utils/resultsExport.ts` has no
`numFmt`), so Excel shows it as a General number (`4E-05`).

## Goals / Non-Goals

**Goals:** a finding above 0 is never written as `0`; the cell still has no floating-point noise for
ordinary values (18, 97.7, 0.0015).

**Non-Goals:** the PDF/table/GeoJSON finding text, the classification, an Excel number format.

## Decisions

1. **Round to 12 significant digits, not to 4 decimals:**
   `Number((finding * 100).toPrecision(12))`. Floating-point noise sits around the 16th
   significant digit, so 12 drop it for any magnitude, and a positive number never rounds to 0.
   - Rejected: no rounding at all. It writes `18.000000000000004` in the formula bar for the
     frontier example.
   - Rejected: more decimals (8 or 10). It only moves the cliff: a flagged finding below the new
     last decimal is still written as 0.
   - Rejected: keep 4 decimals and write the text "< 0,0001" when it rounds to 0. It breaks
     the numeric column (sorting and filtering, which the spec asks for).
2. The function keeps its signature (`LayerResult` in, `number | string` out); the only caller is
   `apps/web/src/utils/resultsExport.ts:201`.

## API contract / data shape / cross-stack wiring

N/A: a web-only formatting change of one Excel cell. No route, model or `NEXT_PUBLIC_*` variable.

## Hazards (Step 2b)

- `apps/web/src/utils/layerCategories.ts`: the cell must stay a number (the spec's
  "sortable in any language"), and the frontier example must not regress into noise
  (`layerCategories.test.ts:153-154`). No other known hazard.
- `apps/web/src/utils/layerCategories.test.ts`: none known.

## Risks / Trade-offs

- [A `required` finding of a few ULPs (`1 − 0.9999999999999999`) is written as `1.11E-14` while its
  label says "ok", because the threshold check tolerates that noise] → accepted: the cell is still
  true to the number analysed and the label doesn't contradict it (it is below any threshold).

## Signal tracing

N/A: the change introduces no signal.
