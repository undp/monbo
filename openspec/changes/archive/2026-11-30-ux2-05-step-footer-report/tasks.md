Groups 1 and 2 are mutually disjoint in files. Tests are written first in each group. Mutant
commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report. Requires `ux2-02` to `ux2-04`.

## 1. The report on the step footer (MB-45)

Files: apps/web/src/components/page/reportGeneration/ReportActions.tsx, apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Fix tripwire, written first and observed red: in `ReportPageContent.test.tsx`, rewrite
      "puts the preview and the download in the page's footer bar" (`:207-219`): the region
      "Acciones del reporte" holds "Generar vista previa" and "Descargar reporte", its computed
      `position` is `fixed`, it reads "1 polígono" and "1 capa", and the sidebar holds neither
      button. Red pre-change (sticky, "Descargar"). Mutant:
      `--file apps/web/src/components/page/reportGeneration/ReportActions.tsx --find 'reportGeneration:actions.download' --replace 'reportGeneration:actions.generatePreview' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 1.2 Fix tripwire (same file): before any preview, "Generar vista previa" has class
      `MuiButton-contained` and "Descargar reporte" `MuiButton-outlined`; after the preview renders
      (the existing "renders the preview only when asked" flow, `:242+`) "Descargar reporte" is the
      contained one and "Generar vista previa" is outlined, off, described by "La vista previa está
      al día.". Red pre-change. Mutant:
      `--file apps/web/src/components/page/reportGeneration/ReportActions.tsx --find 'const previewReady = isPreviewCurrent && previewState === "ready";' --replace 'const previewReady = false;' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 1.3 Regression guard: "turns the preview button off, and says why, without polygons"
      (`:226-240`) stays green once it finds "Descargar reporte". Mutant:
      `--file apps/web/src/components/page/reportGeneration/ReportActions.tsx --find 'reason={reasonText}' --replace 'reason={null}' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`
      (`reasonText` is the translated reason, design.md Decision 1).
- [x] 1.4 Fix tripwire (same file): replace "keeps the preview panel's bottom edge above the footer
      bar" (`:222-224`) with `PREVIEW_PANEL_HEIGHT` containing `` `${STEP_FOOTER_HEIGHT}px` ``. Red
      pre-change (the constant doesn't exist). Mutant:
      `--file apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx --find '${STEP_FOOTER_HEIGHT}px - ' --replace '' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 1.5 Implement design.md Decisions 1 and 2 in `ReportActions.tsx` (`ZipProgress` and
      `DownloadFormatModal` stay siblings outside `StepFooter`) and the height in
      `ReportPreviewPanel.tsx`; locale keys `actions.download`, `actions.polygonsLabel_*`,
      `actions.layersLabel_*` in es and en, `buttons.download` removed.
- [x] 1.6 Not automatable as a mutant-backed test (stacking order is not painted in jsdom): check by
      reading that `ZipProgress` and `DownloadFormatModal` are outside `StepFooter` in
      `ReportActions.tsx`, and say so in your report.

## 2. The old bar and its sizes deleted

Files: apps/web/src/components/page/flow/FlowBottomBar.tsx, apps/web/src/components/page/flow/FlowBottomBar.test.tsx, apps/web/src/components/page/flow/flowLayoutSizes.ts, apps/web/src/components/page/flow/flowLayoutSizes.test.ts, apps/web/src/components/page/flow/flowStyles.ts

- [x] 2.1 Fix tripwire, written first and observed red: new `flowLayoutSizes.test.ts`:
      `RESULTS_SECTION_HEIGHT` contains `` `${APP_HEADER_HEIGHT}px` `` and
      `` `${STEP_FOOTER_HEIGHT}px` `` and not `88px`. Red pre-change (88). Mutant:
      `--file apps/web/src/components/page/flow/flowLayoutSizes.ts --find '${STEP_FOOTER_HEIGHT}px - ' --replace '88px - ' --test apps/web/src/components/page/flow/flowLayoutSizes.test.ts`.
- [x] 2.2 Delete `FlowBottomBar.tsx` and `FlowBottomBar.test.tsx`; remove
      `FLOW_BOTTOM_BAR_HEIGHT` and `NEXT_STAGE_BAR_HEIGHT` and rewrite `RESULTS_SECTION_HEIGHT` and
      its comment (Decision 3); remove `nextStageBackground` from `flowStyles.ts`.

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 3.1 jsdom has no layout. After this change's commit, the orchestrator opens the report page
      with `pnpm dev` at 1366×768 and 390×844: the footer at the bottom, the preview panel's bottom
      edge above it, "Descargar reporte" filled once the preview shows, the ZIP progress of a large
      report over everything. It records the result in the PR.

## 4. Check

Files: (none)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` and `src/locales/usedKeys.test.ts` included).
- [x] 4.2 `grep -rn "FlowBottomBar\|FLOW_BOTTOM_BAR_HEIGHT\|NEXT_STAGE_BAR_HEIGHT\|nextStageBackground" apps/web/src`
      returns nothing.
- [x] 4.3 `openspec validate ux2-05-step-footer-report --strict` passes.
