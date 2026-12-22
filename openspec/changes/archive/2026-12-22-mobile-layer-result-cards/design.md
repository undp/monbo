## Context

All paths below are under `apps/web/src/`.

- `components/page/territorialAnalysis/LayerResultsTable.tsx` builds the columns: `id`, `producer`, `comment` (`ResultCommentCell`, opens the justification modal) and one per analysed layer (`LayerResultsTable.tsx:186-254`). A layer cell classifies the value with the layer's rule and scale and renders a `Chip` with `layerResultText` and `FLOW_RESULT_PILL[resultClass]` (`LayerResultsTable.tsx:207-233`). Layers are grouped by category with `groupLayersByCategory` (`LayerResultsTable.tsx:118-128`). The sticky "Total" row is `footer` (`LayerResultsTable.tsx:282-312`): `ResultCounterChips` per layer from `useResultCountsByMap()`, hidden while a search or a column filter is active (`LayerResultsTable.tsx:283-284`). It renders `FlowDataTable` at `LayerResultsTable.tsx:370-375`.
- The map's chips are inline in `components/page/territorialAnalysis/MapView.tsx:141-185`: a `role="group"` named `t("territorialAnalysis:mapFilters")` of `ButtonBase` pills with `aria-pressed`, label and count, coloured by `FLOW_RESULT_PILL`. Their groups come from `groupFarmsByResult(farms, mapResults, rule, layer)` (`MapView.tsx:62-67`, `utils/layerResults.ts:145`) and their labels from the category's `resultLabels` and `noDataShortText`, dropping "unknown" when empty (`MapView.tsx:71-89`).
- The map's layer selector is `components/page/territorialAnalysis/ResultsMapSelector.tsx:18-94`, a `SearchParamSelector` on `selectedMap` showing each layer's `ResultCounterChips`; `hooks/useSelectedMapName.tsx:6-28` reads the chosen layer (first layer by default).

## Goals / Non-Goals

**Goals:**
- A person who drew one parcel sees its result for every layer on one phone screen.
- The phone reuses the table's classification, pills and counts; nothing new is computed.

**Non-Goals:**
- No per-farm verdict: the cards list each layer's result, never one result for the farm (a per-polygon verdict was removed in December 2026).
- No change to the map view or to the table from 600 px up.
- No new filter semantics: a chip is the map's per-layer class filter.

## Decisions

1. **Extract `LayerResultChips.tsx`** with props `groups` (`{ id, label, count }[]`), `value`, `onChange`, plus an optional leading "all" entry. `MapView` renders it with its groups (no "all"); the cards render it with "Todas" first. Labels and counts are computed by a shared helper, `layerResultGroups(category, farmsByResult, t, language)`, moved from `MapView.tsx:71-89`. Alternative rejected: copying the chips; two copies of colours and labels drift.
2. **Extract `LayerResultPill.tsx`** from the cell render (`LayerResultsTable.tsx:207-233`): props `value`, `category`, `rule`, `scale`, `isPoint`. The table's column and the card both render it.
3. **`LayerResultCard.tsx`**: a `FlowResultCard` (from `mobile-result-cards`) with title = ID, subtitle = producer, then per category group its name (with `LayerCategoryIcon`) and one row per layer: `layerLabel(layer, "short")` and its `LayerResultPill`; at the end the `ResultCommentCell`. No `onOpen`.
4. **`LayerResultsSummary.tsx`**: a block "Total" (reuses `territorialAnalysis:results.total`) listing each layer label with its `ResultCounterChips`, grouped by category, from `useResultCountsByMap()`. Shown only when the table's `footer` would be (same condition).
5. **Phone filtering lives in `LayerResultsTable`.** State `chip: "all" | ResultClass` (default "all"), the chosen layer from `useSelectedMap()`; `rows` passed to `FlowDataTable` are `filteredData` when "all", else `groupFarmsByResult(filteredData, …)[chip]`. The selector and chips render above `FlowDataTable` only below `sm`; on wider screens `rows` stay `filteredData`. `renderCard` and `cardSummary` are passed always (the table ignores them from `sm` up).
6. **New strings:** `territorialAnalysis:results.allChip` = "Todas" / "All".

API contract: N/A, web only. Data shape: N/A. Cross-stack wiring: N/A.

## Risks / Trade-offs

- [`selectedMap` is shared with the map view] → Intended: the layer chosen on the phone list is the one the map opens with, and vice versa.
- [Two stacked filters (chip and search)] → The chip filters what the search left, the same order the map uses (`MapView.tsx:143`, chips hidden while searching). The cards follow the map: chips hidden while a search is active.
- [Card mode recomputes `groupFarmsByResult` on every change] → Same cost as the map, linear in farms.

## Hazards (Step 2b)

- `components/page/territorialAnalysis/LayerResultsTable.tsx`: not-assessable farms smaller than a pixel (#223) and "no data" never counted as ok (`MapView.tsx:60-61`); the pill must keep `classifyResult` with the farm's scale. Justifications never leave the browser (CLAUDE.md invariant): the card only renders the existing cell.
- `components/page/territorialAnalysis/MapView.tsx`: "flagged" is the default group and the list resets the selected farm on change (`MapView.tsx:105-109`); the extraction must keep both.
- `components/page/territorialAnalysis/LayerResultChips.tsx`, `LayerResultCard.tsx`, `LayerResultsSummary.tsx`, `LayerResultPill.tsx`: new files, no known hazard.
- `locales/{es,en}/territorialAnalysis.json`: parity test.

## Signal tracing

N/A: the change introduces no signal between stages.
