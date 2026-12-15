## Why

The design review of 2026-11-27 (item 6) found that the flow's next step is easy to lose: the green
"Siguiente etapa" card sits at the very end of the stage 1 and stage 2 results pages, under tables
that can be thousands of rows long, and the report page's "Generar vista previa" and "Descargar"
sit at the bottom of the sidebar, under the polygon list and the layer list. The team asked for a
fixed footer with clear actions during the whole flow, keeping the next-stage card's green.

## What Changes

- The "Siguiente etapa" card of the stage 1 and stage 2 results pages becomes a **green bar sticky
  at the bottom of the page**: the next stage's number, "Siguiente etapa", its name, its one-line
  description and "Continuar", on the card's green. It goes to the same pages as today.
- The report page's "Generar vista previa" and "Descargar" (with its text) move out of the sidebar
  into a **white bar sticky at the bottom of the page**, the same bar the upload pages and the
  layers page already use, with the reason the preview is off at its left. The ZIP progress and
  the format modal keep working from there.
- The bar's height is one constant, and the results tables and the report preview size themselves
  with it, so their bottom edge is never hidden behind the bar.
- **BREAKING (web only):** `NextStageCard` is replaced by `NextStageBar`.

## Non-goals

- The white bars that already exist (upload pages, stage 2 layers page): they keep their look and
  behaviour.
- A next-stage bar on stage 3 (the report has none, as today) or on the upload and layers pages.
- What "Continuar", "Generar vista previa" and "Descargar" do, the format modal, the ZIP job, or the
  preview's states and texts.
- The results tables, their width, tabs or filters (`results-data-table`,
  `validation-results-tabs`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `analysis-flow-stages`: "A next-stage card closes stages 1 and 2" is replaced by a sticky green
  next-stage bar.
- `report-generation`: "The report is one page with its choices and its preview" — the preview and
  download buttons are in a sticky footer bar, not under the sidebar's sections.

## Impact

- Web only, `apps/web/src/components/page/flow/` (`FlowBottomBar`, `flowLayoutSizes`, new
  `NextStageBar`, removed `NextStageCard`), both results pages' `PageFooter`, and the report's
  `ReportActions`, `ReportPageContent` and `ReportPreviewPanel`, with their tests.
- One new i18n key in `reportGeneration` (es and en): the report bar's accessible name.
- No API, contract or dependency change.
