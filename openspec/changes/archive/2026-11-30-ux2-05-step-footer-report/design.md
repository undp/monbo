## Context

- `ReportActions` renders a `FlowBottomBar` labelled `reportGeneration:actions.barLabel`
  (`apps/web/src/components/page/reportGeneration/ReportActions.tsx:58-97`): a contained
  "Generar/Actualizar vista previa" (off with `reason || rendering`, `:62-74`) and an outlined
  "Descargar" (off with `missing || progress`, `:75-84`), and the reason
  `missing ?? (isPreviewCurrent && previewState === "ready" ? "upToDate" : null)` (`:36`) as
  `#report-preview-reason` (`:88-96`). `ZipProgress` and `DownloadFormatModal` sit outside the bar
  because its stacking context would cap the progress card (`:16-22`, `:98-109`).
- `PREVIEW_PANEL_HEIGHT` subtracts `FLOW_BOTTOM_BAR_HEIGHT`
  (`ReportPreviewPanel.tsx:11`, `:29`); `ReportPageContent.test.tsx:15-17`, `:207-224` pin the
  sticky region and that height.
- `reportGeneration:buttons:download` is used only by `ReportActions.tsx:83`;
  `buttons:downloadZip` is the modal's (`DownloadFormatModal.tsx:195`).
- After `ux2-03` and `ux2-04`, `FlowBottomBar` has no user left, and `NEXT_STAGE_BAR_HEIGHT` is
  read only by it and by `RESULTS_SECTION_HEIGHT` (`flowLayoutSizes.ts:15`), which
  `FlowBottomBar.test.tsx` checks.
- The ticked choice lives in `DataContext.reportGenerationParams` (`selectedFarms`,
  `selectedMaps`; `context/DataContext.tsx:76-85`).

## Goals / Non-Goals

**Goals:** the report on `StepFooter`, "Descargar reporte" as the filled action once the preview is
current; the old bar and constants gone.

**Non-Goals:** see proposal.

## Decisions

### 1. Which button is filled

`const previewReady = isPreviewCurrent && previewState === "ready";`

- `previewReady`: `primary` = download ("Descargar reporte", `icon: "download"`, off with
  `missing || progress`), `secondary` = preview (off: its reason is "upToDate").
- otherwise: `primary` = preview (`icon: "preview"`, off with `reason || rendering`),
  `secondary` = download.

The download stays available without a preview (as today, "with or without a preview",
`ReportActions.tsx:16-21`). `reason` keeps today's derivation and moves to `StepFooter`'s `reason`;
translated once as ``const reasonText = reason ? t(`reportGeneration:actions.${reason}`) : null;``
and passed as `reason={reasonText}`; the old `#report-preview-reason` id becomes `StepFooter`'s
`step-footer-reason`.

Rejected: hiding the preview button once ready (the user may change the choice and need it again;
the audit's mockup keeps both).

### 2. Counters

Two `SummaryStat`s from `reportGenerationParams`: `PentagonOutlinedIcon` with
`actions.polygonsLabel_one/_other` ("polígono"/"polígonos", "polygon"/"polygons"), and
`LayersOutlinedIcon` with `actions.layersLabel_one/_other` ("capa"/"capas", "layer"/"layers").
New `actions.download` "Descargar reporte" / "Download report"; `buttons.download` is removed
(no other user).

### 3. Deletions and sizes

- Delete `flow/FlowBottomBar.tsx` and `flow/FlowBottomBar.test.tsx`; delete
  `nextStageBackground` from `flowStyles.ts` (`:67-68`).
- `flowLayoutSizes.ts`: remove `FLOW_BOTTOM_BAR_HEIGHT` and `NEXT_STAGE_BAR_HEIGHT`;
  `RESULTS_SECTION_HEIGHT = max(420px, calc(100vh - ${APP_HEADER_HEIGHT}px - ${STEP_FOOTER_HEIGHT}px - ${BAR_GAP}px))`.
  Its comment says the section ends `BAR_GAP` above the step footer. `ux2-12` later keeps it only
  for the map view.
- `PREVIEW_PANEL_HEIGHT` uses `STEP_FOOTER_HEIGHT`.
- New `flowLayoutSizes.test.ts` takes over the `RESULTS_SECTION_HEIGHT` check from the deleted bar
  test.

## Risks / Trade-offs

- [The fixed `StepFooter` sits at `zIndex.appBar`; the ZIP progress is at `zIndex.modal`] → the
  progress stays above it and outside it (`ZipProgress.tsx` unchanged).
- [On a phone two buttons and two counters wrap the footer to two rows] → the page's padding
  follows the measured height (`ux2-02`).

## Migration Plan

N/A.

## Open Questions

None.

## API contract

N/A.

## Data shape

N/A.

## Signal tracing

N/A: no new signal.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/reportGeneration/ReportActions.tsx` | `ZipProgress` and `DownloadFormatModal` must stay siblings outside the footer, or the progress card is capped under the header. | `ReportActions.tsx:16-22`, `653ead5` |
| `apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx` | The panel is sticky at top 80 with that height; a wrong constant hides its bottom behind the footer. | `ReportPreviewPanel.tsx:23-29` |
| `apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx` | Several cases find "Descargar" by name and the region "Acciones del reporte"; the region name stays, the button name changes. | `:207-245` |
| `apps/web/src/components/page/flow/flowLayoutSizes.ts` | Map view height and both tables read `RESULTS_SECTION_HEIGHT`; the value shrinks by 16 px (88 → 72). | `flowLayoutSizes.ts:15`, `44ad8c5` |
| `apps/web/src/components/page/flow/flowLayoutSizes.test.ts` (new) | No known hazard. | — |
| `apps/web/src/components/page/flow/flowStyles.ts` | Only `nextStageBackground` goes; `flowHeaderBackground` stays (the flow header uses it). | `flowStyles.ts:64-68` |
| `apps/web/src/components/page/flow/FlowBottomBar.tsx`, `.test.tsx` (deleted) | A leftover import breaks the build. | grep in task 4.2 |
| `apps/web/src/locales/{es,en}/reportGeneration.json` | Parity and used-keys tests. | `src/locales/*.test.ts` |
