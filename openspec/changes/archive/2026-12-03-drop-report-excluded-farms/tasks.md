Web only. Groups 1, 2 and 3 write disjoint files. Tripwires run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"` and the
`--find`/`--replace` pairs below (each `--find` occurs once in its file). Fix tripwires must be seen
red against the pre-change tree before the fix.

## 1. The report document

Globs: apps/web/src/utils/report.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx, apps/web/src/utils/analysisExclusions.ts, apps/web/src/utils/analysisExclusions.test.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Fix tripwire first, in `reportAcceptance.test.tsx`: replace "leaves F10 out of the sheets and lists it with its reason" with "leaves F10 out of every page" (`pages.some(page => page.includes("F10"))` is false). See it red pre-change (the render still passes `excludedFarms`). No post-change mutant: the code path is deleted, and reintroducing the prop fails `tsc`.
- [x] 1.2 Fix tripwire first, in `report.test.tsx`: replace the `describe("the excluded farms section")` block (`report.test.tsx:270-342`) with one test "has no excluded farms section": no page reads "Polígonos excluidos" or "Polygons excluded", in each language. Pre-change, render it with an `excludedFarms` entry to see it red, then drop that argument once the prop is gone.
- [x] 1.3 Regression guard, in `report.test.tsx` "links its index to the sections": the cover's links are exactly `#farm-sheets`, `#methodology`, `#scope`, in that order (drop the `excludedFarms` filter; `redesign-report-pages` later removes the index altogether). Mutant on the post-change tree: `--file apps/web/src/utils/report/sections.tsx --find '["methodology", REPORT_ANCHORS.methodology],' --replace ''` turns it red.
- [x] 1.4 Remove `ExcludedFarmsPage`, `REPORT_ANCHORS.excludedFarms`, `CoverPage`'s `hasExcludedFarms` and its index entry (`sections.tsx:68,205-230,335-375`), and the `exclusionReasonText` / `ReportExcludedFarm` import.
- [x] 1.5 Remove `excludedFarms` from `ReportDocument` (`report.tsx:19,97,113-114,143-153`) and from `renderProps` in `report.test.tsx` and `reportAcceptance.test.tsx` (`reportAcceptance.test.tsx:19,54-60,113`).
- [x] 1.6 Remove `ReportExcludedFarm` and `exclusionReasonText` from `analysisExclusions.ts`, and the `describe("exclusionReasonText")` block of `analysisExclusions.test.ts` (`:124-161`).
- [x] 1.7 Remove `reportGeneration.excludedFarms` and `reportGeneration.coverPage.index.excludedFarms` from both locales.

## 2. Worker and protocol

Globs: apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx, apps/web/src/workers/reportPdfClient.test.ts

- [x] 2.1 Remove `excludedFarms` from `ReportPdfRequest`, the ZIP `start` command, `ZipJob` and `renderDocument` (`reportPdfProtocol.ts:10,32,52`; `reportPdf.worker.tsx:20,85,100,127,151,173,209`), and from the worker and client tests' fixtures (`EXCLUDED`, `reportPdfClient.test.ts:18,30`).
- [x] 2.2 Rewrite "translates an exclusion reason with the worker's own namespaces" (`reportPdf.worker.test.tsx:318-341`) as "translates a country alert with the worker's own namespaces": `countryAlertText(ALERTS[0], t)` through the document's `t` reads the Spanish alert text. Regression guard; mutant: `--file apps/web/src/workers/reportPdf.worker.tsx --find '"territorialAnalysis", "polygonValidation"]' --replace '"territorialAnalysis"]'` turns it red.

## 3. ReportContext stops sending them

Globs: apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx

- [x] 3.1 Fix tripwire first, in `ReportContext.test.tsx`: with `territorialAnalysisParams.excludedFarms` holding F10, the render request and the ZIP `start` have no `excludedFarms` property; replace the `describe("ReportProvider with farms left out of the analysis")` block (`ReportContext.test.tsx:124-230`, its fixtures included) that expected it. See it red pre-change.
- [x] 3.2 Remove the `excludedFarms` mapping, `farmProducer`, the `Selection.excludedFarms` field, its member of `key`, and the two request fields (`ReportContext.tsx:28,70,181-185,238,265-272,281,294,352,385,434`). Keep `countryAlerts` and `analysisRun.id` in `key`.
- [x] 3.3 Mutant for 3.1 on the post-change tree: `--file apps/web/src/context/ReportContext.tsx --find 'satelliteBackground: satelliteFor(s),' --replace 'satelliteBackground: satelliteFor(s), excludedFarms: [],'` turns it red.

## 4. Checks

Files: openspec/changes/drop-report-excluded-farms/tasks.md

- [x] 4.1 `grep -rn "exclusionReasonText\|ReportExcludedFarm\|excludedFarms:" apps/web/src/utils/report* apps/web/src/workers apps/web/src/context/ReportContext.tsx` prints nothing.
- [x] 4.2 From `apps/web`: `pnpm exec vitest run src/utils src/workers src/context src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
