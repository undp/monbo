## Why

On the report page "Descargar" is an outlined button next to the blue "Generar vista previa", even
once the preview is ready (MB-45), and the bar is iteration 1's white `FlowBottomBar`, not the
shared `StepFooter` (MB-01). With this change the report is the last flow page on `StepFooter`,
and the old bar, its green tone and its height constants can go.

## What Changes

- The report's actions move to `StepFooter` (landmark "Acciones del reporte"):
  - counters: ticked polygons and ticked layers;
  - the reason ("Elige al menos un polígono.", "Elige al menos una capa.", "La vista previa está
    al día.") as today;
  - one filled button: "Generar/Actualizar vista previa" until the preview of the current choice is
    shown, then "Descargar reporte"; the other one is outlined.
- `FlowBottomBar` (and its test), the `nextStage` background, `FLOW_BOTTOM_BAR_HEIGHT` and
  `NEXT_STAGE_BAR_HEIGHT` are deleted; `RESULTS_SECTION_HEIGHT` and the preview panel's height are
  computed with `STEP_FOOTER_HEIGHT`.

## Non-goals

- The download modal, the ZIP progress and the preview itself: unchanged (the ZIP progress stays
  outside the footer, as iteration 1 required).
- The PDF's content: MB-46 (country name) is `ux2-24`; the PDF is out of the type scale.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-generation`: "The report is one page with its choices and its preview" — the footer
  bar becomes the step footer with counts, and "Descargar reporte" is the filled button once the
  preview is current.

## Impact

- `apps/web/src/components/page/reportGeneration/ReportActions.tsx`, `ReportPreviewPanel.tsx`,
  `ReportPageContent.test.tsx`.
- `apps/web/src/components/page/flow/flowLayoutSizes.ts` (+ new test), `flowStyles.ts`.
- Deleted: `apps/web/src/components/page/flow/FlowBottomBar.tsx`, `FlowBottomBar.test.tsx`.
- Locales `reportGeneration.json` (es, en).
