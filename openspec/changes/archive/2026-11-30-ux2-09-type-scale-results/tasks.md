Group 1 (the guard) is disjoint from groups 2 and 3 (the sweep, split by stage), and 2 and 3 are
disjoint from each other. Run mutants from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code after this change. The guard's names are `ux2-01`'s. If they differ,
use the equivalent single-site edit and record it. Sizes come from design.md's table. No other line
changes.

## 1. The guard covers both results areas

Files: apps/web/src/config/typeScale.test.ts

- [x] 1.1 Fix tripwire, written first and observed red before groups 2 and 3. Append
  `"components/page/polygonsValidation"` and `"components/page/territorialAnalysis"` to
  `SWEPT_PATHS`. Red pre-sweep: its failure lists, among others, `ValidationKpis.tsx:119 26`,
  `ValidationResultsTable.tsx:420 64` and `LayerCategoryPicker.tsx:30 10`. Mutant (post-change):
  `--file apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx --find 'fontSize: 28,' --replace 'fontSize: 30,' --test apps/web/src/config/typeScale.test.ts`.

## 2. Sweep the validation results

Files: apps/web/src/components/page/polygonsValidation/ValidationKpis.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx

- [x] 2.1 `ValidationKpis.tsx:119` 26 → 28, and `:127` 13 → 14.
- [x] 2.2 `ValidationResultsTable.tsx`:
  - `:143` 12.5 → 12;
  - `:168` and `:463` 14.5 → 14;
  - `:399` 15 → 14;
  - `:420` `<MomboIcon sx={{ fontSize: 64 }} />` → `<MomboIcon sx={{ width: 64, height: 64 }} />`
    (Decision 2).
- [x] 2.3 Regression guard, observed green: `ValidationKpis.test.tsx`,
  `ValidationResultsTable.test.tsx` and `PolygonsValidationUploadDataPageContent.test.tsx` stay green
  unchanged. Mutant (the guard catches the illustration if it returns to `fontSize`):
  `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find '<MomboIcon sx={{ width: 64, height: 64 }} />' --replace '<MomboIcon sx={{ fontSize: 64 }} />' --test apps/web/src/config/typeScale.test.ts`.

## 3. Sweep the territorial analysis

Files: apps/web/src/components/page/territorialAnalysis/ResultsMapSelector.tsx, apps/web/src/components/page/territorialAnalysis/MapsDetailsModal.tsx, apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx, apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx, apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx

- [x] 3.1 `ResultsMapSelector.tsx:45` 18 → 20. `MapsDetailsModal.tsx:115` 13.5 → 14.
- [x] 3.2 `CategorySummaryCards.tsx:115` and `:163` 13 → 14, `:128` 30 → 28, and `:138` 15 → 14.
- [x] 3.3 `TerritorialAnalysisLayersPageContent.tsx:439` 14.5 → 14. `LayerResultsSection.tsx:21`
  15 → 14.
- [x] 3.4 `MapView.tsx:153` and `:224` 13 → 14, and `:266` 11.5 → 12.
- [x] 3.5 `SubsetBanner.tsx:68` and `:134` 14.5 → 14, and `:160` 13.5 → 14.
- [x] 3.6 `LayerResultsTable.tsx:50` 13 → 14 and `:253` 18 → 20. `FarmsList.tsx:151` 13 → 14 and
  `:167` 12.5 → 12.
- [x] 3.7 `LayerCategoryPicker.tsx`:
  - `:30` 10 → 12;
  - `:113` 17 → 16;
  - `:121` and `:131` 13.5 → 14;
  - `:199` 14.5 → 14;
  - `:215` 13 → 14.
- [x] 3.8 If any other file under the two paths still fails the guard (code added by `ux2-02` to
  `ux2-05`), move its values with `ux2-06` Decision 1's rule and list each one in your report.
- [x] 3.9 Regression guard, observed green: every `territorialAnalysis/*.test.tsx` listed in
  design.md stays green unchanged. None asserts a size. Mutant (the guard catches the tag):
  `--file apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx --find 'fontSize: 12,' --replace 'fontSize: 10,' --test apps/web/src/config/typeScale.test.ts`.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 jsdom has no layout. After the commit, the orchestrator opens with `pnpm dev`, at 1366×768
  and 390×844:
  - the validation results: the cards, the table's status cells, and the empty state of a search
    with no match (the Monbo icon still 64 px);
  - the layers page: tags and cards;
  - the territorial results: cards, table and map view legend.

  It records the result in the PR. The coder ticks this once the hand-off is in its report. A
  failure comes back as a review-round fix.

## 5. Check

Files: (none expected)

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 5.2 `openspec validate ux2-09-type-scale-results --strict` passes.
