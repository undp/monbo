Groups 1 and 2 write disjoint file sets. Run web tests from `apps/web` with
`pnpm exec vitest run <path>`.

## 1. Shared scope counters

Files: apps/web/src/components/page/territorialAnalysis/AnalysisScopeStats.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx

- [x] 1.1 Create `AnalysisScopeStats.tsx` as in `design.md` § Decisions 1. Move the two `SummaryStat`s from `TerritorialAnalysisLayersPageContent.tsx:528-554` into it, unchanged.
- [x] 1.2 In `TerritorialAnalysisLayersPageContent.tsx`, render `<AnalysisScopeStats polygons={analysedFarmsCount} layers={draftLayers.length} categories={selectedCategoriesCount} />` as `counters`. Drop the imports that become unused, such as `PentagonOutlinedIcon` and `SummaryStat`. Keep `LayersOutlinedIcon` if the page still uses it elsewhere (`:485`).
- [x] 1.3 **Regression guard: the layers footer text is unchanged.** This covers the existing summaries at `TerritorialAnalysisLayersPageContent.test.tsx:165,263,780`. Mutant: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/AnalysisScopeStats.tsx --find '"territorialAnalysis:uploadDataPage:layersInLabel"' --replace '"territorialAnalysis:uploadDataPage:polygonsLabel"' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx --expect red`.

## 2. Results footer

Files: apps/web/src/components/page/territorialAnalysis/PageFooter.tsx, apps/web/src/components/page/flow/PageFooters.test.tsx

- [x] 2.1 In `PageFooter.tsx`, read `farmsData` from `useVisibleDataForAnalysisPage()` and `analysedLayers` from `useAnalysedLayers()`. Pass `counters={<AnalysisScopeStats polygons={farmsData.length} layers={analysedLayers.length} categories={new Set(analysedLayers.map(({ categoryId }) => categoryId)).size} />}` to `StepFooter`. Update the doc comment.
- [x] 2.2 **Fix tripwire: the results footer shows the scope.** In `PageFooters.test.tsx`, extend "shows no farm counts and goes to the report":
  - the footer text, read the same way as the layers page test's `summary()`, contains "7 polígonos" and "1 capa en 1 categoría";
  - it still contains none of "sin observaciones", "con observaciones" or "sin dato".

  It is red against the current `PageFooter.tsx`.
- [x] 2.3 **Fix tripwire: categories are distinct categories, not layers.** Add a test with 7 farms and 3 analysed layers, two of one category and one of another, all with results. Expect "3 capas en 2 categorías". Mutant: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/PageFooter.tsx --find 'new Set(analysedLayers.map(({ categoryId }) => categoryId)).size' --replace 'analysedLayers.length' --test apps/web/src/components/page/flow/PageFooters.test.tsx --expect red`.
- [x] 2.4 **Regression guard: a selected layer without results is not counted.** Add a test with 2 selected layers where only 1 has results, and expect "1 capa en 1 categoría". Mutant: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/PageFooter.tsx --find 'layers={analysedLayers.length}' --replace 'layers={analysedLayers.length + 1}' --test apps/web/src/components/page/flow/PageFooters.test.tsx --expect red`.

## 3. Specs

Files: openspec/changes/results-footer-analysis-scope/**

- [x] 3.1 Run `openspec validate results-footer-analysis-scope --strict`, then archive the change (`openspec archive results-footer-analysis-scope`).
- [x] 3.2 Do not edit `docs/`. The `documenter` updates `docs/onboarding.md`'s footer table.
