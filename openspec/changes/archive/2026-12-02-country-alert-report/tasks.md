Groups 1 and 2 write disjoint files; group 3 depends on both. Informative only: run them in order.

## 1. Recording the alerts with the analysis

Files: apps/web/src/context/DataContext.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx

- [x] 1.1 `territorialAnalysisParams.countryAlerts` (type, doc comment, initial `[]`) in `DataContext.tsx`; `renderWithData.tsx` default `[]`; any other literal `tsc` flags.
- [x] 1.2 The analysis page stores `validation.countryAlerts.filter((alert) => !excludedIds.has(alert.farmId))` in the same `setTerritorialAnalysisParams` call (design §1).
- [x] 1.3 Test in the page's existing test file (mocking `@/api/*`, as it does): with stage 1 results holding an alert for an analysed farm and one for an excluded farm, the params keep only the analysed farm's; a direct entry stores the alerts of the validation made then. Mutant: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find "(alert) => !excludedIds.has(alert.farmId)" --replace "() => true" --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx` must go red. If the page has no test file, create it next to the component with the same setup as its siblings.

## 2. The sheet

Files: apps/web/src/utils/report.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx

- [x] 2.1 `ReportDocument` takes `countryAlerts` and passes each farm's alert to `FarmSheetPage`; `FarmSheetPage` adds the note to "País / Región" (design §2–3).
- [x] 2.2 `report.test.tsx`: Spanish `outside_declared_country` (`PE`) prints "Fuera del país declarado (PE). Límite aproximado (Natural Earth 1:50m)."; English `crosses_border` prints "Crosses the border (CO, EC). Approximate border (Natural Earth 1:50m)."; a farm without alert prints neither; the alert goes on its own farm's sheet only. Mutant: `… --file apps/web/src/utils/report/sections.tsx --find "countryAlert ?" --replace "false ?" --test apps/web/src/utils/report.test.tsx` must go red (the literal design §3 pins).

## 3. Carrying the alerts to the worker

Files: apps/web/src/context/ReportContext.tsx, apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx, apps/web/src/workers/reportPdfClient.test.ts

- [x] 3.1 `ReportContext` selection adds `countryAlerts` to the object and its `key`, and sends them in its three worker requests; both request shapes in `reportPdfProtocol.ts` add the field; the worker passes it to `ReportDocument` (design §2).
- [x] 3.2 `reportPdf.worker.test.tsx`: the document props receive the request's `countryAlerts` for the full report and for each per-farm PDF (as it asserts `excludedFarms` today, `:172-173`); fix `reportPdfClient.test.ts` fixtures. Mutant: `… --file apps/web/src/workers/reportPdf.worker.tsx --find "countryAlerts={params.countryAlerts}" --replace "countryAlerts={[]}" --test apps/web/src/workers/reportPdf.worker.test.tsx` must go red.
- [ ] 3.3 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` green.
