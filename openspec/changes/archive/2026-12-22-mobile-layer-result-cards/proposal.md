## Why

Stage 2's results are the reason a producer uses Monbo, and on a 375 px phone they are off screen: the first layer column starts at x = 446 (measured on `dev`, 22 Dec 2026). The user decided (22 Dec 2026) that on phones these results are cards, filtered with quick chips by one layer's result, as the map already does, with a summary on top.

## What Changes

- Below 600 px stage 2's results use `FlowDataTable`'s card mode (from `mobile-result-cards`):
  - **Summary on top:** each analysed layer, grouped by category, with its result counts: the same counts the table's "Total" row shows. Hidden while a search or filter narrows the list, as the "Total" row is.
  - **Layer and chips:** the map's layer selector (`?selectedMap=`) and chips "Todas", "<flagged label>", "<ok label>" and "Sin dato" for that layer, each with its count. A chip lists only the farms of that class for that layer. "Sin dato" shows only when it has farms, like on the map.
  - **One card per farm:** its ID and producer, then each category with its layers and each layer's result pill (the table's cell), and its justification control.
- The chips are extracted from the map view into one component that both use.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: on a phone the results are cards with a summary and per-layer quick chips.

## Impact

- `apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx`, `MapView.tsx`, new `LayerResultChips.tsx`, `LayerResultCard.tsx`, `LayerResultsSummary.tsx`, `LayerResultPill.tsx`, locales and tests.
- From 600 px up nothing changes.
- No API, contract or environment change. Results, classes and counts are computed by the existing helpers; nothing new is computed.
