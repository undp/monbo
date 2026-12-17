Groups 1, 2 and 3 are mutually disjoint in files (2 and 3 import what group 1 adds). Mutant
commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report.

## 1. The bar's tones and the shared sizes

Files: apps/web/src/components/page/flow/FlowBottomBar.tsx, apps/web/src/components/page/flow/FlowBottomBar.test.tsx, apps/web/src/components/page/flow/flowLayoutSizes.ts

- [x] 1.1 `FlowBottomBar.test.tsx` (new), written first. Render the bar with
      `render(<FlowBottomBar action={<button>Go</button>}>left</FlowBottomBar>)` (no providers
      needed) and read computed styles (base rules; jsdom applies no media queries). Cases:
      a) regression guard: without `tone` and `label`, the bar is not a `region`, its `position` is
         `sticky`, `bottom` is `0px` and `min-height` is `72px`. Mutant:
         `--file apps/web/src/components/page/flow/FlowBottomBar.tsx --find 'position: "sticky",' --replace 'position: "static",' --test apps/web/src/components/page/flow/FlowBottomBar.test.tsx`.
      b) fix tripwire (red pre-change, the prop is ignored): with `label="Acciones"`, there is a
         `region` named "Acciones" holding "left" and "Go". Mutant:
         `--file apps/web/src/components/page/flow/FlowBottomBar.tsx --find 'aria-label={label}' --replace '' --test apps/web/src/components/page/flow/FlowBottomBar.test.tsx`.
      c) fix tripwire (red pre-change): with `tone="nextStage"`, `min-height` is
         `${NEXT_STAGE_BAR_HEIGHT}px` (88px). Mutant:
         `--file apps/web/src/components/page/flow/FlowBottomBar.tsx --find 'tone === "nextStage" ? NEXT_STAGE_BAR_HEIGHT : FLOW_BOTTOM_BAR_HEIGHT' --replace 'FLOW_BOTTOM_BAR_HEIGHT' --test apps/web/src/components/page/flow/FlowBottomBar.test.tsx`.
      d) fix tripwire (red pre-change, the constants don't exist): `RESULTS_SECTION_HEIGHT` contains
         `` `${APP_HEADER_HEIGHT}px` `` and `` `${NEXT_STAGE_BAR_HEIGHT}px` ``. Mutant:
         `--file apps/web/src/components/page/flow/flowLayoutSizes.ts --find '${NEXT_STAGE_BAR_HEIGHT}px - ' --replace '' --test apps/web/src/components/page/flow/FlowBottomBar.test.tsx`.
- [x] 1.2 `flowLayoutSizes.ts`: the constants and `RESULTS_SECTION_HEIGHT` of design.md
      Decision 3, with the comment rewritten (the section ends `BAR_GAP` above the next-stage bar).
- [x] 1.3 `FlowBottomBar.tsx`: the `tone` and `label` props of Decision 1; the default tone's
      styles stay byte-for-byte as today apart from `minHeight` reading `FLOW_BOTTOM_BAR_HEIGHT`.
      Update the doc comment.

## 2. Green next-stage bar on stages 1 and 2

Files: apps/web/src/components/page/flow/NextStageBar.tsx, apps/web/src/components/page/flow/NextStageCard.tsx, apps/web/src/components/page/polygonsValidation/PageFooter.tsx, apps/web/src/components/page/territorialAnalysis/PageFooter.tsx, apps/web/src/components/page/flow/NextStageCards.test.tsx

- [x] 2.1 Fix tripwire, written first and observed red: in `NextStageCards.test.tsx`, a case per
      footer (stage 1 and stage 2): the `region` "Siguiente etapa" has computed `position`
      `sticky` and `min-height` `88px`. Red pre-change (the card is not sticky). Mutant
      (post-change):
      `--file apps/web/src/components/page/flow/FlowBottomBar.tsx --find 'position: "sticky",' --replace 'position: "static",' --test apps/web/src/components/page/flow/NextStageCards.test.tsx`.
- [x] 2.2 Regression guard: the two existing cases (`:25-45`: heading "Análisis territorial" /
      "Reporte", the country in the description, "Continuar" → `router.push` to
      `/territorial-analysis/layers` and `/report-generation`, no dialog) stay unchanged and green.
      Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/PageFooter.tsx --find 'localizedPath("/report-generation", i18n.language)' --replace 'localizedPath("/report-generation/x", i18n.language)' --test apps/web/src/components/page/flow/NextStageCards.test.tsx`.
- [x] 2.3 Create `NextStageBar.tsx` (design.md Decision 2) and delete `NextStageCard.tsx`.
- [x] 2.4 Both `PageFooter`s render `NextStageBar` with today's props and routes; update their
      doc comments ("bar", not "card").

## 3. White footer bar on the report page

Files: apps/web/src/components/page/reportGeneration/ReportActions.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.tsx, apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 3.1 Fix tripwire, written first and observed red: in `ReportPageContent.test.tsx`, a new
      case "puts the preview and the download in the page's footer bar": the `region` "Acciones del
      reporte" holds the buttons "Generar vista previa" and "Descargar", has computed `position`
      `sticky`, and the `complementary` landmark "Opciones del reporte" holds neither button. Red
      pre-change (no such region). Mutant (post-change):
      `--file apps/web/src/components/page/reportGeneration/ReportActions.tsx --find 'label={t("reportGeneration:actions.barLabel")}' --replace '' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 3.2 Fix tripwire (same file): extend "turns the preview button off, and says why"
      (`:199-209`) so "Elige al menos un polígono." is found `within` the "Acciones del reporte"
      region. Red pre-change. Same mutant as 3.1.
- [x] 3.3 Fix tripwire (same file): `PREVIEW_PANEL_HEIGHT` (from `./ReportPreviewPanel`) contains
      `` `${FLOW_BOTTOM_BAR_HEIGHT}px` ``. Red pre-change. Mutant:
      `--file apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx --find '${FLOW_BOTTOM_BAR_HEIGHT}px - ' --replace '' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 3.4 Add `actions.barLabel` to both locales: "Acciones del reporte" / "Report actions".
- [x] 3.5 Implement Decisions 4 and 5: `ReportActions` returns the bar plus `ZipProgress` and
      `DownloadFormatModal` as siblings outside it; `ReportPageContent` renders it after the grid,
      inside `ReportProvider`; `ReportPreviewPanel` uses `PREVIEW_PANEL_TOP` and the new height.
      Every other case of `ReportPageContent.test.tsx` stays green unchanged.
- [x] 3.6 Not automatable as a mutant-backed test (the failure is a stacking order jsdom doesn't
      paint): check by reading that `ZipProgress` and `DownloadFormatModal` are rendered outside
      the `FlowBottomBar` element in `ReportActions.tsx`, and say so in your report.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [x] 4.1 jsdom has no layout. After this change's commit, the orchestrator opens with `pnpm dev`
      at 1366×768 and at 390×844: the validation results with more rows than fit (the green bar
      stays at the bottom while scrolling, and the table's last row is visible above it once the
      section's own scroll reaches its end); the analysis results (same, and the map view's height
      looks as before); the report page (the white bar stays at the bottom; the preview panel's
      bottom edge is above the bar; on the phone the reason wraps above the buttons). It records
      the result in the PR. The coder ticks this once the hand-off is in its report; a failure
      comes back as a review-round fix.

## 5. Check

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` and `src/locales/usedKeys.test.ts` included).
- [x] 5.2 `grep -rn "NextStageCard" apps/web/src` returns nothing.
- [x] 5.3 `openspec validate flow-sticky-footer` passes.
