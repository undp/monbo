## 1. Shared pill and chips

Globs: apps/web/src/components/page/territorialAnalysis/LayerResultPill.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultPill.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultChips.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultChips.test.tsx, apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx

- [x] 1.1 Extract `LayerResultPill` from `LayerResultsTable.tsx:207-233`; the layer column renders it.
- [x] 1.2 Extract `LayerResultChips` and `layerResultGroups` from `MapView.tsx:71-89` and `:141-185`; `MapView` renders them, unchanged in output.
- [x] 1.3 Test `LayerResultPill.test.tsx` (regression guard): a value over the threshold renders the flagged text and colour; `null` renders "Sin dato"; a farm smaller than a pixel renders the not-assessable text. Mutant: `--find "classifyResult(value, rule, scale)" --replace "classifyResult(value, rule, null)"`.
- [x] 1.4 Test `LayerResultChips.test.tsx` (regression guard): with an "all" entry, it is first; the pressed chip has `aria-pressed="true"`; clicking calls `onChange` with its id; "unknown" is absent when its count is 0 via `layerResultGroups`. Mutant: `--find "id !== \"unknown\" || " --replace "true || "`.
- [x] 1.5 Keep `MapView.test.tsx` and `LayerResultsTable.test.tsx` green.

## 2. Cards, summary and phone filter

Globs: apps/web/src/components/page/territorialAnalysis/LayerResultCard.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultCard.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSummary.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 2.1 Create `LayerResultCard` and `LayerResultsSummary` (design decisions 3 and 4).
- [x] 2.2 In `LayerResultsTable`: below `sm` render `ResultsMapSelector` and `LayerResultChips` (with "Todas") above the list, hidden while searching; filter `rows` by the chosen chip for the chosen layer; pass `renderCard` and `cardSummary` (only when `footer` is defined).
- [x] 2.3 Add `results.allChip`: "Todas" / "All".
- [x] 2.4 Test `LayerResultCard.test.tsx` (regression guard): renders the ID, producer, each category name and each layer's pill; the justification control opens via its callback.
- [x] 2.5 Tests in `LayerResultsTable.test.tsx` with `stubViewportWidth(375)`:
  - fix tripwire: one card per farm and no `table`. Mutant: `--find "renderCard={" --replace "data-x={"`.
  - fix tripwire: choosing the flagged chip of the first layer lists only its flagged farms and the chip shows their count. Mutant: `--find "chip === \"all\"" --replace "true"` (adjusted to the written filter).
  - regression guard: the summary lists each layer's counts; with a `search` param it is absent. Mutant: `--find "cardSummary={footer ?" --replace "cardSummary={true ?"` (adjusted).
  - regression guard: at 1440 px the table renders and no chip group is present.
