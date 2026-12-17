Groups 1–4 write disjoint file sets. Group 5 only touches `openspec/`.
Run web tests from `apps/web` with `pnpm exec vitest run <path>`.

## 1. Remove the summary cards from the results page

Files: apps/web/src/app/[locale]/territorial-analysis/page.tsx, apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx, apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.test.tsx, apps/web/src/utils/layerResults.ts, apps/web/src/utils/layerResults.test.ts, apps/web/src/config/theme.ts, apps/web/src/config/theme.test.tsx

- [x] 1.1 In `app/[locale]/territorial-analysis/page.tsx`, remove the `CategorySummaryCards` import (line 10) and `<CategorySummaryCards />` (line 46). Keep `FlowPage wide`, `AnalysisOutdatedGuard`, `PageTitle`, `LayerResultsSection` and `PageFooter` as they are.
- [x] 1.2 Delete `components/page/territorialAnalysis/CategorySummaryCards.tsx` and `CategorySummaryCards.test.tsx`.
  - Done when `grep -rn CategorySummaryCards apps/web/src` returns nothing.
  - **Per-task testing note:** no page test is added. The page is an async server component with no existing test harness (`find apps/web/src/app -name '*.test.tsx'` lists only an admin page). The guard is structural: the component file no longer exists, so any import of it fails `tsc` and `pnpm run build`. Manual check: `pnpm dev`, run an analysis, and confirm that `/territorial-analysis` shows the head and then directly the "Resultado por polígono y capa" section.
- [x] 1.3 In `utils/layerResults.ts`, delete these, since they lose every caller:
  - `countClasses`;
  - `CategorySummary`;
  - `CategoryFarmClasses`;
  - `classifyFarmsByCategory`;
  - `summarizeCategories`;
  - `summarizeFarmResults`.

  Keep these unchanged, because `farmCategoryResults.ts` and `report/sections.tsx` use them:
  - `classifyFarmInCategory` and its doc comment;
  - `groupLayersByCategory`;
  - `classifyResult`;
  - `resultScale`;
  - `categoryRule`.
- [x] 1.4 In `utils/layerResults.test.ts`, remove the `summarizeCategories` and `summarizeFarmResults` imports and the `describe` blocks that only exercise them:
  - `summarizeCategories`;
  - `summarizeFarmResults`;
  - "summaries with a farm smaller than one pixel".

  Keep the `classifyFarmInCategory` block (`:225-239`) unchanged.
- [x] 1.5 **Regression guard: the category rule is untouched by the cleanup.** This is the existing `classifyFarmInCategory` block in `layerResults.test.ts`. Mutant: `falsify.mjs --file apps/web/src/utils/layerResults.ts --find 'if (classes.length === 0 || classes.includes("unknown")) return "unknown";' --replace 'if (classes.length === 0) return "unknown";' --test apps/web/src/utils/layerResults.test.ts --expect red`.
- [x] 1.6 In `config/theme.ts`, remove `meterFlagged` and `meterUnknown` from `ResultPalette` and `RESULT_COLORS` (`:46-47`, `:63-64`). In `config/theme.test.tsx`, remove them from the expected palette (`:48-49`).
- [x] 1.7 **Fix tripwire: the palette has no meter colors.** It is the `toEqual` in `config/theme.test.tsx` once 1.6 edits it, and it is red against the pre-change `theme.ts`. Mutant: `falsify.mjs --file apps/web/src/config/theme.ts --find '  neutralBackground: "#eef2f6",' --replace '  neutralBackground: "#eef2f6", meterFlagged: "#f2b8b2",' --test apps/web/src/config/theme.test.tsx --expect red`.

## 2. Remove the counters from the results step footer

Files: apps/web/src/components/page/territorialAnalysis/PageFooter.tsx, apps/web/src/components/page/flow/PageFooters.test.tsx

- [x] 2.1 In `PageFooter.tsx`, stop passing `counters` to `StepFooter`. Remove what becomes unused:
  - `summarizeFarmResults` and the `useMemo` over it;
  - the `DataContext` and `useVisibleDataForAnalysisPage` reads;
  - the three MUI icons;
  - `SummaryStat`;
  - any React import left unused.

  Keep `label`, `back` ("Cambiar capas" → `useChangeLayers`) and `primary` ("Ir al reporte"). Update the doc comment (`:17-20`) so it no longer says it counts farms.
- [x] 2.2 **Fix tripwire: the analysis footer shows no farm counts.** In `PageFooters.test.tsx`, rewrite "counts the farms across the categories and goes to the report" (`:132-142`) as "shows no farm counts and goes to the report":
  - assert that the footer's `textContent` contains none of "sin observaciones", "con observaciones" and "sin dato";
  - keep the "Ir al reporte" → `/report-generation` assertion.

  This test is red against the pre-change `PageFooter.tsx`. Mutant: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/PageFooter.tsx --find 'label={t("flow:stepFooter.label")}' --replace 'label={t("flow:stepFooter.label")} counters={<span>0 sin observaciones</span>}' --test apps/web/src/components/page/flow/PageFooters.test.tsx --expect red`.
- [x] 2.3 Keep "changes layers from the footer as the head's button does" (`:144-150`) and the "both footers" block passing unchanged. If `analysisContext()` keeps fields that are now unused, leave them: the other tests share it.

## 3. Drop the texts only the removed summaries used

Files: apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 3.1 From both locales, remove these keys:
  - `results.summaryLabel`;
  - `results.okOfTotal`;
  - `results.flaggedCount`;
  - `results.noDataCount`;
  - `results.noDataRule`;
  - `results.noDataFarms`;
  - `results.noDataMore`;
  - `footer.ok`, `footer.flagged` and `footer.unknown`.

  Keep `results.layerCount` (used by `PageTitle.tsx`), `results.totalNoObservations` and `footer.toReport`.
- [x] 3.2 Done when `pnpm exec vitest run src/locales` passes: `locales.test.ts` checks parity, and `usedKeys.test.ts` checks that no remaining code names a removed key. Before deleting each key, grep it under `apps/web/src` to confirm it has no other user.

## 4. Let the validation notice close on its own

Files: apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx

- [x] 4.1 In `PolygonsValidationUploadDataPageContent.tsx:111-112`, change the `someToReview` branch's `type: "warning"` to `type: "info"`. Do not touch the `manualValidationsDropped` warning (`:116-121`) or the error notices.
- [x] 4.2 **Fix tripwire: the summary notice is information.** In the test (`:237-238`), expect `type: "info"` for "Validación lista: 1 listo, 3 por revisar". It is red against the pre-change page. Mutant (the 16-space indentation of the `someToReview` branch): `falsify.mjs --file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find '                type: "info",' --replace '                type: "warning",' --test apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx --expect red`. If the find is not single-site after the edit, report `PLAN CONFLICT:` rather than widening it.
- [x] 4.3 **Regression guard: dropped manual validations stay a warning.** This is the existing "keeps the dropped manual validations as their own warning" (`:266-286`). Mutant: `falsify.mjs --file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find '            type: "warning",' --replace '            type: "info",' --test apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx --expect red`. This must be single-site after 4.1.

## 5. Specs and final checks

Files: openspec/changes/simplify-territorial-results-summary/**

- [ ] 5.1 Run `openspec validate simplify-territorial-results-summary --strict` and fix any delta format errors.
- [ ] 5.2 From `apps/web`, run `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test`. All must pass.
- [ ] 5.3 Do not edit `docs/`: `docs/onboarding.md:107` and `:260` mention the summary cards and the meter, and the `documenter` updates them in this PR.
