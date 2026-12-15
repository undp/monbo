## Context

- Both `PageFooter`s render `NextStageBar` with a title, a description and "Continuar"
  (`apps/web/src/components/page/polygonsValidation/PageFooter.tsx:15-36`,
  `apps/web/src/components/page/territorialAnalysis/PageFooter.tsx:9-23`); they are mounted last
  in their pages' `FlowPage wide` (`app/[locale]/polygons-validation/page.tsx:30`, `:60`;
  `app/[locale]/territorial-analysis/page.tsx:37`, `:48`).
- Stage 1: `farmValidationViews` gives each farm one `kind` — `geometryError`,
  `validatedManually`, `overlap` or `ready`, in that order (`apps/web/src/utils/validationResults.ts:27-31`,
  `:53-78`) — and `validationTabOf` puts it in the valid or inconsistent tab
  (`:233-234`). The summary cards count a farm with an overlap and a geometry error in both
  (`countsInKpi`, `:214-225`).
- Stage 2: `summarizeCategories` classifies each farm per category with `classifyFarmInCategory`
  (any flagged → flagged; else any unknown or no layer → unknown; else ok)
  (`apps/web/src/utils/layerResults.ts:135-139`, `:181-206`). `CategorySummaryCards` feeds it the
  visible farms and results (`useVisibleDataForAnalysisPage`) with the analysed maps and the
  categories (`CategorySummaryCards.tsx:28-45`).
- "Cambiar capas" drops the draft and opens the layers page (`ChangeLayersButton.tsx:17-35`).
- `NextStageCards.test.tsx` pins the region "Siguiente etapa", the headings, "Continuar" and the
  sticky 88 px bar.

## Goals / Non-Goals

**Goals:** both results pages on `StepFooter` with per-farm counts that never double count.

**Non-Goals:** see proposal.

## Decisions

### 1. Validation footer

- New `countByKind(views)` in `validationResults.ts`, returning
  `{ ready: number; review: number; error: number }`: `ready` counts the valid tab
  (`validationTabOf(view) === "valid"`), `error` the `geometryError` kind, `review` the remaining
  inconsistent farms (overlap). Each farm counts once, so the three add up to the farms.
- `PageFooter` reads `farmsData` and `polygonsValidationResults` from `DataContext`, builds the
  views with `farmValidationViews` in a `useMemo` (null results → zero counts) and renders:

  ```tsx
  <StepFooter
    wide
    label={t("flow:stepFooter.label")}
    counters={<>{ready}{review}{error} as SummaryStat with CheckCircleOutlineRounded, WarningAmberRounded, ErrorOutlineRounded}</>}
    back={{ label: t("polygonValidation:footer.editUpload"), onClick: () => router.push(localizedPath("/polygons-validation/upload-data", lang)) }}
    primary={{ label: ready > 0 ? t("polygonValidation:footer.analyze", { count: ready }) : t("polygonValidation:footer.toAnalysis"), onClick: () => router.push(localizedPath("/territorial-analysis/layers", lang)), icon: "forward" }}
  />
  ```

- Texts (`polygonValidation.json`, `footer`): `ready_one/_other` "listo"/"listos",
  `review` "por revisar", `error` "con error", `editUpload` "Editar carga",
  `analyze_one` "Analizar {{count}} polígono", `analyze_other` "Analizar {{count}} polígonos",
  `toAnalysis` "Ir al análisis"; English "ready", "to review", "with errors", "Edit upload",
  "Analyze {{count}} polygon(s)", "Go to the analysis".
- The button is never off: today's "Continuar" isn't, and the layers page lets the user analyse
  every polygon when none is valid.

Rejected: reusing `countsInKpi` (it counts a farm in two cards by design, so the counters would not
add up to the farms).

### 2. Analysis footer

- New `summarizeFarmResults(farms, results, layers, categories): Record<ResultClass, number>` in
  `layerResults.ts`: for each farm, its class in each analysed category (as
  `summarizeCategories` computes it), then across categories with the same rule
  (`classifyFarmInCategory` over the per-category classes). Implement it by sharing the per-farm,
  per-category classification with `summarizeCategories` (extract a small internal function), not
  by copying it. No analysed category → every farm unknown.
- `PageFooter` reads the same inputs as `CategorySummaryCards` and renders `StepFooter wide` with
  three `SummaryStat`s (`ok` "sin observaciones", `flagged` "con observaciones", `unknown`
  "sin dato" — the existing `noDataShortText` wording), back "Cambiar capas" and primary
  "Ir al reporte" (`icon: "forward"`) to `/report-generation`.
- `ChangeLayersButton.tsx` exports `useChangeLayers()` (the `setAnalysisDraft(null)` + push it does
  today) and uses it; the footer's back calls the same hook.
- Texts (`territorialAnalysis.json`, `footer`): `ok` "sin observaciones" / "with no findings",
  `flagged` "con observaciones" / "with findings", `unknown` "sin dato" / "no data", `toReport`
  "Ir al reporte" / "Go to the report"; the back label reuses `results.changeLayers`.

Rejected: counting per layer or per the first category (a farm flagged in one category and ok in
another would read "libre").

### 3. Deletions

`flow/NextStageBar.tsx` and `flow/NextStageCards.test.tsx` are deleted; `flow.json` loses
`nextStage` (es and en). `FlowBottomBar`'s `nextStage` tone and `nextStageBackground` stay until
`ux2-05` deletes the bar (no user after this change).

## Risks / Trade-offs

- [The footer recomputes the views on every render of the page] → `useMemo` on the context values;
  the table already computes them the same way.
- [Counters disagree with the summary cards when a farm has an overlap and an error] → by design:
  the cards count kinds, the footer counts farms; `ux2-13` makes the notice count farms too.

## Migration Plan

N/A.

## Open Questions

None.

## API contract

N/A: no API change.

## Data shape

N/A: two pure functions over existing state.

## Signal tracing

N/A: no new signal.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/polygonsValidation/PageFooter.tsx` | The country text in the old description goes away; nothing else reads it. Routing to the layers page (not a modal) must stay. | `PageFooter.tsx:29-33`, spec "A next-stage bar closes stages 1 and 2" |
| `apps/web/src/components/page/territorialAnalysis/PageFooter.tsx` | Must read the *visible* data (`useVisibleDataForAnalysisPage`), or its counts differ from the cards on a subset. | `CategorySummaryCards.tsx:34-35` |
| `apps/web/src/components/page/territorialAnalysis/ChangeLayersButton.tsx` | The draft reset must stay with the head's button. | `ChangeLayersButton.tsx:12-16`, `:26-30` |
| `apps/web/src/utils/validationResults.ts` | `ux2-13` adds a tab counter in the same file; keep `countByKind` separate and pure. | `ux2-13` design |
| `apps/web/src/utils/layerResults.ts` | `summarizeCategories` feeds the cards and (with `farmCategoryResults`) the report rule; extracting the shared classification must not change its output, which `layerResults.test.ts` pins. | `layerResults.ts:181-206`, `utils/farmCategoryResults.ts:56` |
| `apps/web/src/utils/*.test.ts` | No known hazard. | — |
| `apps/web/src/components/page/flow/NextStageBar.tsx`, `NextStageCards.test.tsx` (deleted) | A leftover import breaks the build; grep after deleting. | `653ead5` |
| `apps/web/src/components/page/flow/PageFooters.test.tsx` (new) | `makeDataContext` must stay a complete context value. | `src/test/renderWithData.tsx:12-17` |
| `apps/web/src/locales/{es,en}/*.json` | Parity and used-keys tests. | `src/locales/*.test.ts` |
