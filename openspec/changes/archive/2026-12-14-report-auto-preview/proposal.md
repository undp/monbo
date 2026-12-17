## Why

On the report page nothing renders until the user presses "Generar vista previa" and waits
about 10 seconds behind a spinner that says nothing about progress. Then the footer swaps its
buttons: "Descargar reporte" moves from the outlined left slot to the filled right slot. The
10 Dec 2026 design review (R1) asked for the preview to start on its own, with a visible
progress, and for "Descargar reporte" to stay the main action in one place.

## What Changes

- Entering the report page with at least one polygon and one layer ticked renders the preview
  on its own, once per visit. Entering with an empty choice renders it as soon as the choice has
  a polygon and a layer. Later changes still leave the preview stale until "Actualizar vista
  previa" (no automatic re-render).
- While the preview's map images are fetched, the panel shows a determinate progress bar,
  "Preparando los mapas: N de M"; then the existing spinner while the PDF is assembled.
- The step footer always has "Descargar reporte" as its filled (primary) button, at the right,
  and "Actualizar vista previa" as the outlined (secondary) one. "Generar vista previa" goes
  away.
- The automatic preview sends the `report_requested` usage event, as the button did (see the
  design's open point for Gate 1).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-generation`: the preview renders on entry instead of on request; the footer's
  buttons keep their places; the stale notice refers to "Actualizar vista previa".
- `usage-tracking`: `report_requested` is sent when the preview renders on entry, or on
  "Actualizar vista previa".

## Impact

- `apps/web/src/context/ReportContext.tsx` (preview progress), `apps/web/src/utils/layerImages.ts`
  (`fetchLayerImages` reports progress).
- New `apps/web/src/hooks/useAutoReportPreview.ts`.
- `apps/web/src/components/page/reportGeneration/ReportActions.tsx`, `ReportPreviewPanel.tsx`.
- `apps/web/src/locales/{es,en}/reportGeneration.json`.
- Tests: `components/page/reportGeneration/ReportPageContent.test.tsx`,
  `context/ReportContext.test.tsx`, `utils/layerImages.test.ts`.
- More `POST /layer_analysis/generate-image` calls: each visit to the report page now fetches
  the choice's images (and a non-large report also pre-renders the download). No API or
  contract change.
