## Context

The scale, the guard and the rounding rule come from `ux2-01` and `ux2-06` (Decision 1). This change
sweeps `components/page/polygonsValidation/` and `components/page/territorialAnalysis/`.

Sizes this change touches (opened in this run):

| File | Line | Today | After |
|---|---|---|---|
| `polygonsValidation/ValidationKpis.tsx` | 119 (KPI number) | 26 | 28 |
| `polygonsValidation/ValidationKpis.tsx` | 127 | 13 | 14 |
| `polygonsValidation/ValidationResultsTable.tsx` | 143 | 12.5 | 12 |
| `polygonsValidation/ValidationResultsTable.tsx` | 168, 463 | 14.5 | 14 |
| `polygonsValidation/ValidationResultsTable.tsx` | 399 | 15 | 14 |
| `polygonsValidation/ValidationResultsTable.tsx` | 420 (`MomboIcon`) | `fontSize: 64` | `width: 64, height: 64` |
| `territorialAnalysis/ResultsMapSelector.tsx` | 45 (icon) | 18 | 20 |
| `territorialAnalysis/MapsDetailsModal.tsx` | 115 | 13.5 | 14 |
| `territorialAnalysis/CategorySummaryCards.tsx` | 115, 163 | 13 | 14 |
| `territorialAnalysis/CategorySummaryCards.tsx` | 128 (number) | 30 | 28 |
| `territorialAnalysis/CategorySummaryCards.tsx` | 138 | 15 | 14 |
| `territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | 439 ("Cómo leer cada capa") | 14.5 | 14 |
| `territorialAnalysis/MapView.tsx` | 153, 224 | 13 | 14 |
| `territorialAnalysis/MapView.tsx` | 266 | 11.5 | 12 |
| `territorialAnalysis/LayerResultsSection.tsx` | 21 | 15 | 14 |
| `territorialAnalysis/SubsetBanner.tsx` | 68, 134 | 14.5 | 14 |
| `territorialAnalysis/SubsetBanner.tsx` | 160 | 13.5 | 14 |
| `territorialAnalysis/LayerResultsTable.tsx` | 50 | 13 | 14 |
| `territorialAnalysis/LayerResultsTable.tsx` | 253 (icon) | 18 | 20 |
| `territorialAnalysis/FarmsList.tsx` | 151 | 13 | 14 |
| `territorialAnalysis/FarmsList.tsx` | 167 | 12.5 | 12 |
| `territorialAnalysis/LayerCategoryPicker.tsx` | 30 (`Tag`) | 10 | 12 |
| `territorialAnalysis/LayerCategoryPicker.tsx` | 113 | 17 | 16 |
| `territorialAnalysis/LayerCategoryPicker.tsx` | 121, 131 | 13.5 | 14 |
| `territorialAnalysis/LayerCategoryPicker.tsx` | 199 | 14.5 | 14 |
| `territorialAnalysis/LayerCategoryPicker.tsx` | 215 | 13 | 14 |

These are already on the scale and need no edit:
- `GeometryInconsistencyModal.tsx:67` (14);
- `ValidationResultsTable.tsx:150` (16);
- `NoObservationsCounterChip.tsx:48` (14);
- `CategorySummaryCards.tsx:100,107` (20, 16);
- `TerritorialAnalysisLayersPageContent.tsx:446,496` (16);
- `MapView.tsx:229,262` (14, 16);
- `LayerResultsTable.tsx:176` (16);
- `FarmsList.tsx:217` (14).

## Goals / Non-Goals

**Goals:** every size of both results areas is on the scale, and the guard covers them.

**Non-Goals:**
- The PDF report: react-pdf's own A4 point scale, and its pagination is audit evidence.
- The audit's results items (later changes). `ux2-19` shortens the resolution `Tag` and drops its
  uppercase; this change only lifts it from 10 to 12 px.

## Decisions

1. **The batch's rule applies with no exception.** Both KPI numbers land on 28. Validation's 26 and
   territorial's 30 now match, which the audit's consistency items ask for.
2. **Illustrations use width and height.** `MomboIcon` is an `SvgIcon` (`components/icons/MomboIcon.tsx:3-5`).
   `sx={{ width: 64, height: 64 }}` keeps its 64 px, since `sx` overrides the root's 1em size.
   - Rejected: 64 → 42, which would shrink the empty state.
3. **Literals, not tokens** (as `ux2-06`, Decision 2).

API contract: N/A, styling only. Data shape: N/A. Cross-stack wiring: N/A. Signal tracing: N/A.
No marker, label, verdict or state is emitted for another stage.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `polygonsValidation/ValidationKpis.tsx` | The cards became informational in iteration 1. Their tests pin roles, not sizes. | d2ce848; `ValidationKpis.test.tsx` |
| `polygonsValidation/ValidationResultsTable.tsx` | The status cell's text (`:143`, `:168`) sits in a measured virtualized row (iteration 1). Height changes are measured, not estimated, so this is safe. `ux2-12`/`ux2-13` rewrite parts of this file later. | d2ce848, #148, #147 |
| `territorialAnalysis/LayerCategoryPicker.tsx` | The `Tag` (`:25-48`) has `nowrap`, an ellipsis and 0.1em letter spacing. At 12 px the uppercase resolution text cuts sooner, until `ux2-19` shortens it (MB-36). The picker is also used by `reportGeneration/ReportLayerPicker.tsx`. | #149, #148, #144 |
| `territorialAnalysis/MapView.tsx` | The legend and the group pills share the map's fixed height below md. Bigger text could crowd the legend over the map. | 44ad8c5 "give the results map a fixed height below md" |
| `territorialAnalysis/CategorySummaryCards.tsx` | None known (30 → 28 only shrinks). | 2ec53d4, #148 |
| `territorialAnalysis/LayerResultsTable.tsx`, `LayerResultsSection.tsx` | The table shares `FlowDataTable` (measured rows). None known. | 0951429 |
| `territorialAnalysis/SubsetBanner.tsx`, `FarmsList.tsx`, `ResultsMapSelector.tsx`, `MapsDetailsModal.tsx` | None known. | #148, #144, 1bf0355, #159 |
| `territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | `:496` lives in the bottom bar that `ux2-03` moves into `StepFooter`. It may be gone; nothing to do then. | #149, #148 |
| `config/typeScale.test.ts` | Its names are `ux2-01`'s. Adapt the edit. | `ux2-01` |

## Risks / Trade-offs

- [Risk] No layout in jsdom. → Mitigation: the manual check of group 3.
