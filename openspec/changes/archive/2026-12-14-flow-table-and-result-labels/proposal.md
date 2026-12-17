## Why

Two findings of the design review on stage 2's results:

- **AT1.** The sticky "Total sin observaciones" row sits over the data with a see-through
  background: with the table unscrolled, QA-003 and QA-004 read through it. The footer is painted
  `rgba(255, 255, 255, 0.7)` (`components/page/flow/FlowDataTable.tsx:276`) and its cells are
  transparent (`:160`).
- **AT2.** For QA-005, a point, the pill reads "< 0,1 % · Fuera de la frontera agrícola" in red: a
  near-zero percentage next to "outside" reads as a contradiction, and for a point the percentage
  means nothing. For a polygon, the bare percentage doesn't say what it measures.
  `layerResultText` builds `${findingText} · ${label}` for every flagged result
  (`utils/resultLabels.ts:30`); it feeds the table's pill (`LayerResultsTable.tsx:211`) and the
  farm's detail (`FarmDetails.tsx:80`).

## What Changes

- The sticky footer row of the results tables gets an opaque white background and a hairline on
  its top edge, so no row shows through it.
- A flagged result of a **point** reads only the category's flagged label ("Fuera de la frontera
  agrícola"), with no percentage.
- A flagged result of a **polygon** says what the percentage measures: "18% del área · Fuera de la
  frontera agrícola" / "18% of the area · Outside the agricultural frontier".
- Both apply where `layerResultText` is used: stage 2's results table and the farm's detail on the
  map. The side list of farms (`FarmsList`) and the PDF keep their texts, as the user decided.

## Non-goals

- `FarmsList`'s pill, the PDF report and the Excel/GeoJSON exports.
- Moving the totals row to the top of the table.
- The validation tabs (`validation-tabs-match-summary-cards`).
- `docs/`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `results-data-table`: a sticky footer row is opaque and edged.
- `territorial-analysis`: how a flagged result reads for points and polygons, in the table and in
  the farm's detail.

## Impact

- Web: `src/components/page/flow/FlowDataTable.tsx`, `src/utils/resultLabels.ts`, its three callers
  (`LayerResultsTable.tsx`, `FarmDetails.tsx`, `FarmsList.tsx`), `locales/{es,en}/common.json`, and
  tests.
- No API, contract or numeric change: the ratio and the classification are untouched; only the
  label's wording changes.
