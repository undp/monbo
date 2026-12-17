## Why

The first change of EUDR-6 (undp/monbo#198), `subpixel-not-assessable-classification`, makes a farm
smaller than one pixel of a layer "not assessable" (`unknown`) in the classification module. The
stage 2 screens still call the classification without the farm's area and the layer's pixel size
(`apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx:172,197`,
`FarmsList.tsx:120`, `MapView.tsx:64-71`, `FarmDetails.tsx:42-44`,
`apps/web/src/hooks/useNoObservationsCountByMap.tsx:18-21`). Until they pass them, the results table
would call a 40 m² farm "Sin pérdida detectada" while the report says it is not assessable, which
`result-classification` forbids ("Every view uses the classification").

## What Changes

- The layer reading of stage 2 (`useLayerRules`) also returns the layer, so each view can build the
  farm's scale.
- The results table cell, the map popup and the farm list show "No evaluable a N m" for a
  not-assessable result, with the "no data" colour, and sort it with the results without data.
- The map's "No data" group, the per-layer counter, the category summary cards, the footer counts and
  the report's farm list count it as `unknown` (missing data), never as without observations.
- The admin's category preview passes no scale (it previews a threshold, not a farm).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `result-classification`: stage 2 shows a not-assessable result with its label and counts it as
  missing data.

## Non-goals

- No new map group, filter option or counter for "not assessable": it goes with "No data"
  (design decision 1 of `subpixel-not-assessable-classification`).
- The PDF report (next change).

## Impact

- `apps/web/src/hooks/useLayerRules.ts`, `useNoObservationsCountByMap.tsx`, and the stage 2 and
  report-list components that classify, with their tests.
