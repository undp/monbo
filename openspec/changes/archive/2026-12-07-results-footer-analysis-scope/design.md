## Context

The layers page's step footer already shows the analysis scope. In
`components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:526-555` it renders
two `SummaryStat`s (`components/page/flow/SummaryStat.tsx`):

- `PentagonOutlinedIcon` with `analysedFarmsCount` and `uploadDataPage.polygonsLabel`;
- `LayersOutlinedIcon` with `draftLayers.length`, `uploadDataPage.layersInLabel`, a bold
  `selectedCategoriesCount` and `uploadDataPage.categoriesLabel`.

`selectedCategoriesCount` is `new Set(draftLayers.map(({ categoryId }) => categoryId)).size`
(`:193-196`).

The results page's `PageFooter` (`components/page/territorialAnalysis/PageFooter.tsx`) now passes no
`counters` to `StepFooter`. The results data it needs is already exposed:

- `useVisibleDataForAnalysisPage().farmsData` gives the farms on screen. The head's subtitle counts
  the same list (`PageTitle.tsx:35-37`).
- `useAnalysedLayers()` (`hooks/useAnalysedLayers.ts:10-22`) gives `selectedMaps` restricted to
  layers with results.

## Goals / Non-Goals

**Goals:**

- The results footer shows "N polígonos" and "M capas en K categorías", with the layers page's
  icons and texts.
- One component renders those two counters on both footers.

**Non-Goals:**

- Any count by result. The removal decided in `simplify-territorial-results-summary` stands.
- Changing the layers page footer's numbers, its reason text or its buttons.
- New i18n keys.

## Decisions

1. **Extract `AnalysisScopeStats`** into `components/page/territorialAnalysis/AnalysisScopeStats.tsx`.
   It takes props `{ polygons: number; layers: number; categories: number }` and renders exactly
   the two `SummaryStat`s the layers page renders today: same icons, same keys, and the same bold
   category number styled `{ color: FLOW_COLORS.ink, fontSize: 16 }`.

   The layers page passes `analysedFarmsCount`, `draftLayers.length` and
   `selectedCategoriesCount`. Rejected alternative: duplicating the JSX in `PageFooter`, which would
   let the two footers drift.
2. **Results counts.** `PageFooter` computes the counts like this:
   - `polygons = farmsData.length`, from `useVisibleDataForAnalysisPage`;
   - `layers = analysedLayers.length`, from `useAnalysedLayers`;
   - `categories = new Set(analysedLayers.map(({ categoryId }) => categoryId)).size`, the same
     formula as the layers page.

   The tripwire mutant in `tasks.md` depends on the literal expression
   `new Set(analysedLayers.map(({ categoryId }) => categoryId)).size`.

### Data shape, API contract, cross-stack wiring

- **Data shape:** N/A. The change only reads existing context.
- **API contract:** N/A. The change is web-only.
- **Cross-stack wiring:** N/A for the same reason.

### Signal tracing

N/A. The change introduces no new signal.

### Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `TerritorialAnalysisLayersPageContent.tsx` | The extraction changes the footer's text or spacing. Three tests read it literally ("3 polígonos · 2 capas en 2 categorías"). | test `:120-127,165,263,780` |
| `PageFooter.tsx` | A layer without results counted as analysed would make the footer disagree with the head. `useAnalysedLayers` filters by results. | `useAnalysedLayers.ts:15-20`; `PageTitle.tsx:38-40` |
| `PageFooters.test.tsx` | `analysisContext()` has 7 farms and 1 layer. The 2-category case needs its own context. | `PageFooters.test.tsx:116-127` |
| `AnalysisScopeStats.tsx` (new) | None known. | — |

## Risks / Trade-offs

- [The footer repeats the head's "N polígonos cruzados con M capas"] → This is accepted. It is the
  product owner's request, and it adds the category count and keeps the scope visible while
  scrolling.

## Migration Plan

None.

## Open Questions

None.
