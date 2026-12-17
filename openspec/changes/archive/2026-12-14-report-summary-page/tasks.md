Requires `report-sheet-review-fixes` applied (its `categoryCoverage` and the "Polígono <ID>"
locators). Group 1 is disjoint from the others; groups 2–4 share `sections.tsx`/`report.tsx`
and the locale files in order. FT = fix tripwire (observe red before the fix), RG = regression
guard (falsify on the post-change tree with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`).
Run web tests from `apps/web` with `pnpm exec vitest run <path>`.

## 1. The summary model

Files: apps/web/src/utils/reportSummary.ts, apps/web/src/utils/reportSummary.test.ts

- [x] 1.1 FT, test first in `utils/reportSummary.test.ts` (factories from `@/test/factories`): buckets — a farm with one flagged and one unknown category is `flagged`; all ok is `ok`; no flagged with one ok and one unknown is `unknown`; a farm with a layer of an unknown category (orphan group) and the rest ok is `unknown`; every result `null` is `unknown`; `counts` add up to `farmCount`. Red (module missing).
- [x] 1.2 Implement `reportSummary`, `categoryCell` and `sumDeclared` in `utils/reportSummary.ts` as design D1 states, with the five literal expressions D1 fixes (`.every((l) => l.notAssessableAt !== null)`, the `const status = …` line, `const key = unit.trim().toLowerCase();`, the `toPrecision(15)` sum, and `(g) => g.coverageEnd === map.periodEnd`). Green.
- [x] 1.3 Tests for cells: a 40 m² farm with `0` on two 30 m layers → `{ unknown, notAssessable: true }`; the same farm with a `null` on a third layer → `notAssessable: false`; a `null` value never yields `notAssessableAt`. Mutant: `--file apps/web/src/utils/reportSummary.ts --find ".every((l) => l.notAssessableAt !== null)" --replace ".every((l) => l.notAssessableAt === null)" --test apps/web/src/utils/reportSummary.test.ts` → red.
- [x] 1.4 Tests for buckets' mutant: `--find "classes.every((c) => c === \"ok\")" --replace "classes.some((c) => c === \"ok\")"` on `reportSummary.ts` with `--test apps/web/src/utils/reportSummary.test.ts` → red (the ok+unknown farm).
- [x] 1.5 Tests for production: 12000 "kg", 400 "KG", 3 " t " and 0 "kg" → totals `[{kg, 12400}, {t, 3}]`, `undeclared` 1; `NaN` and `-5` are undeclared; an empty unit is its own total; `sumDeclared([0.1, 0.2])` is `0.3`. Mutants: `--find "Number(values.reduce((sum, value) => sum + value, 0).toPrecision(15))" --replace "values.reduce((sum, value) => sum + value, 0)"` and `--find "const key = unit.trim().toLowerCase();" --replace "const key = unit.trim();"`, each with `--test apps/web/src/utils/reportSummary.test.ts` → red.
- [x] 1.6 Tests for coverage: GFW and TMF ending 2023-12-31, farms producing until 2025-06-15, 2025-01-15 and 2023-06-30 → one Deforestación group with both layer ids and `farms` 2; IDEAM with `periodEnd` null → in `unknownLayerIds`; a non-temporal category and an all-covered category → absent. Mutant: `--find "(g) => g.coverageEnd === map.periodEnd" --replace "(g) => false"` with `--test apps/web/src/utils/reportSummary.test.ts` → red.

## 2. The summary page in the PDF

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 2.1 FT, test first in `utils/report.test.tsx` (new block "the summary page"): with the file's two-or-more-farm fixture, `pages[1]` starts with "RESUMEN Resumen del análisis", has the counts and one row per farm with its category labels, its production text and the page footer "ID de análisis"; with one farm, no page starts with "RESUMEN" and `pages[1]` is the sheet. Production "12.400 kg · 3 t" and "1 polígono sin producción declarada" (design D2), English labels for one case. Red pre-change.
- [x] 2.2 Add `categoryCellLabel` and `SummaryPage` to `sections.tsx`, styles to `styles.ts`, the D4 locale keys (es and en), and in `FarmSheetPage` replace `onlyNotAssessable` and its class lines with `categoryCell` (design D1). Insert the page in `ReportDocument` after the cover with exactly `{farmsData.length > 1 && (`; export `SummaryDocument` (design D2). Green.
- [x] 2.3 Mutants for 2.1: `--file apps/web/src/utils/report.tsx --find "{farmsData.length > 1 && (" --replace "{farmsData.length < 1 && ("` → the two-farm test red; `--replace "{farmsData.length >= 1 && ("` → the one-farm test red (both `--test apps/web/src/utils/report.test.tsx`).
- [x] 2.4 RG: the whole existing `report.test.tsx` and `reportFields.test.tsx` stay green (they now see the summary as page 2: fix only page-index assumptions, never an assertion's meaning). The sheet's chips keep their texts; the 1.3 mutant applied with `--test apps/web/src/utils/reportAcceptance.test.tsx` turns the existing "F07 reads NO EVALUABLE" case red (proves the sheet now uses the shared `categoryCell`).

## 3. Acceptance: the ten EUDR cases' summary

Files: apps/web/src/utils/reportAcceptance.test.tsx

- [x] 3.1 FT: add a `describe.each(["A", "B"])` block "the summary of the ten regression farms": `pages[1]` is the summary, reads 9 analysed, 4 "Con observaciones", 3 "Sin observaciones", 2 "Sin dato o no evaluables", has no "F10", and its rows read F01/F02/F04/F08 "REQUIERE VERIFICACIÓN", F03/F05/F06 "SIN PÉRDIDA DETECTADA", F09 "SIN DATO", and F07 "SIN DATO" (A) / "NO EVALUABLE" (B). Red pre-change. No existing assertion changes; `regressionResults.json` is not regenerated.
- [x] 3.2 After group 2 it is green. Mutant: `--file apps/web/src/utils/reportSummary.ts --find "classes.includes(\"flagged\") ? \"flagged\"" --replace "classes.includes(\"unknown\") ? \"flagged\"" --test apps/web/src/utils/reportAcceptance.test.tsx` → red.

## 4. The summary in both ZIPs

Files: apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx, apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx

- [x] 4.1 FT, test first in `reportPdf.worker.test.tsx` (read the ZIP with `JSZip.loadAsync`, as `zipComment` does at `:74-78`): a `perFarm` request of 2 farms in es has `00-resumen.pdf` plus both `report_farm_*.pdf`, and one `pdf()` call received a document whose props carry a `summary` with `farmCount` 2; in en the name is `00-summary.pdf`; a `perFarm` of 1 farm has no summary file; a large job started with a `summary` gets `00-resumen.pdf` at `finish`, one started with `summary: null` doesn't, and a cancelled job never calls `pdf()` for it. Red pre-change.
- [x] 4.2 Add `summary: ReportSummary | null` to the `start` command (`reportPdfProtocol.ts:47-61`); in the worker, add the summary file to `perFarm` with exactly `if (request.farms.length > 1)` and to the job at `finish` with exactly `if (state.summary)`, both rendered with `SummaryDocument` and named `t("reportGeneration:summary.fileName")` (design D3). Green. Mutants (each `--test apps/web/src/workers/reportPdf.worker.test.tsx`): `--find "if (request.farms.length > 1)" --replace "if (request.farms.length > 2)"` → red; `--find "if (state.summary)" --replace "if (!state.summary)"` → red.
- [x] 4.3 FT, test first in `context/ReportContext.test.tsx` (the large-report block, `:722-960`): the ZIP job's `start` carries a `summary` equal to `reportSummary(farms, results, maps, categories)` of the selection; red pre-change. Then send it from `runZipJob` with exactly `summary: s.farms.length > 1 ? reportSummary(s.farms, s.results, s.maps, s.categories) : null,`. Green. Mutant: `--file apps/web/src/context/ReportContext.tsx --find "summary: s.farms.length > 1 ?" --replace "summary: s.farms.length < 1 ?" --test apps/web/src/context/ReportContext.test.tsx` → red.
- [x] 4.4 RG: the existing worker and context tests stay green (the `start` fixtures gain `summary: null` where they build the command by hand, `worker.test.tsx:118`, `:171`, `:222`, `:304`, `:361`).
- [ ] 4.5 From `apps/web`: `pnpm exec vitest run`, `pnpm exec tsc --noEmit`, `pnpm run lint` pass; `config/typeScale.test.ts` stays green (`utils/report/` is exempt).
