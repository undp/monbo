## Why

Iteration 1 closed both results pages with a green "Siguiente etapa" bar whose button says
"Continuar". The user decided (iteration 2, decision 2) that the shared `StepFooter` replaces it:
the counts at the left, a back link, and one blue button named for what it does. The audit's
mockups give the counts and labels: "7 listos · 2 por revisar · 1 con error · ← Editar carga ·
Analizar 7 polígonos →" on the validation results, and "1 libre · 4 con observaciones · 2 sin dato ·
← Cambiar capas · Ir al reporte →" on the analysis results.

## What Changes

- Validation results footer: counters "N listos" (ready or validated manually), "N por revisar"
  (overlaps), "N con error" (geometry errors), one per farm; "Editar carga" back to the stage 1
  upload; primary "Analizar N polígonos" with N the ready farms, or "Ir al análisis" when there is
  none; it opens the stage 2 layers page as "Continuar" does today.
- Analysis results footer: counters per farm across every analysed category, "N sin
  observaciones", "N con observaciones", "N sin dato"; "Cambiar capas" back (as the head's
  button: drops the draft and opens the layers page); primary "Ir al reporte".
- Two pure helpers: `countByKind` (validation) and `summarizeFarmResults` (analysis).
- `NextStageBar` and its texts are deleted; the next-stage requirement is removed from the specs.

## Non-goals

- The tables' own scrolling and labels (MB-30, MB-31, MB-42): `ux2-12`, `ux2-12b`.
- The validation notice's count (MB-24): `ux2-13`, which reuses the same per-farm partition.
- Deleting `FlowBottomBar`, its `nextStage` tone and the old height constants: `ux2-05`.
- Renaming "sin observaciones" per category: the footer is across categories, so it uses the
  generic wording (category labels differ, e.g. "Libre" only fits deforestation).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `analysis-flow-stages`: removes "A next-stage bar closes stages 1 and 2".
- `territorial-analysis`: "The results page follows the flow's layout" ends with the step footer
  instead of the next-stage bar.
- `validation-results`: adds "The validation results page's footer counts the farms".

## Impact

- `apps/web/src/components/page/polygonsValidation/PageFooter.tsx`,
  `apps/web/src/components/page/territorialAnalysis/PageFooter.tsx`, `ChangeLayersButton.tsx`.
- `apps/web/src/utils/validationResults.ts`, `apps/web/src/utils/layerResults.ts` and their tests.
- Deleted: `apps/web/src/components/page/flow/NextStageBar.tsx`, `NextStageCards.test.tsx`
  (replaced by `PageFooters.test.tsx`).
- Locales `flow.json`, `polygonValidation.json`, `territorialAnalysis.json` (es, en).
