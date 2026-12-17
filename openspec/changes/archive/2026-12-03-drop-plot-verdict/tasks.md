Web only. Group 1 and group 2 write disjoint files; group 3 closes the batch. Tripwires run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"` and the
`--find`/`--replace` pairs below (each `--find` occurs once in its file). Fix tripwires must be seen
red against the pre-change tree before the fix.

Group 3 (sample PDFs) is manual: it needs the API with rasters, the web and a browser. Its automated
check is `sampleReports.test.ts`.

## 1. The report without the verdict

Globs: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx, apps/web/src/utils/plotVerdict.ts, apps/web/src/utils/plotVerdict.test.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Fix tripwire first, in `report.test.tsx`: replace `describe("a farm's verdict")` (`:431-582`) with "a farm sheet has no verdict": no page reads "Veredicto de la parcela" / "Plot verdict", and the methodology contains the operator paragraph (in both languages) under "Hallazgo y umbral" / its English heading. See it red pre-change. Mutant: `--file apps/web/src/utils/report/sections.tsx --find 't("reportGeneration:methodology:operatorText")' --replace '""'`.
- [x] 1.2 Fix tripwire first, in `report.test.tsx` `describe("a farm smaller than one pixel")` (`:584-717`): rewrite the verdict assertions as category-card assertions per the `category-report` delta (F07: the Deforestación chip reads "NO EVALUABLE"; finer + coarse: "No evaluable"; flagged + not assessable: "REQUIERE VERIFICACIÓN"; null + not assessable: "SIN DATO"; 900 m²: "SIN PÉRDIDA DETECTADA"; English "NOT ASSESSABLE"; the 10 000 m size written alike in chip and note). The "NO EVALUABLE" ones are red pre-change (the card reads "SIN DATO"). Mutant: `--file apps/web/src/utils/report/sections.tsx --find '.every(({ notAssessableAt }) => notAssessableAt !== null)' --replace '.every(({ notAssessableAt }) => notAssessableAt === null)'`.
- [x] 1.3 Fix tripwire first, in `reportAcceptance.test.tsx`: replace `verdictOf` with a reader of the Deforestación card (from the category's name to the next category or the end of the sheet) and keep every case's expected text: A — F01/F02/F04/F08 "REQUIERE VERIFICACIÓN", F03 "SIN PÉRDIDA DETECTADA", F05/F06/F07/F09 "SIN DATO", F07's GFW and TMF rows "No evaluable a 30 m"; B — F05/F06 "SIN PÉRDIDA DETECTADA", F07 "NO EVALUABLE"; English F07 "NOT ASSESSABLE"; and no page reads "Veredicto de la parcela". Red pre-change (the verdict block still exists; F07 B reads "SIN DATO" on the card).
- [x] 1.4 Implement design decisions 1–3 in `sections.tsx`: remove `PlotVerdictCard`, `verdictSentence`, the `plotVerdict` call and the methodology's verdict section; add the category chip's "No evaluable" helper; print `methodology.operatorText` after `subPixel.methodText`. Delete `utils/plotVerdict.ts` and `plotVerdict.test.ts`.
- [x] 1.5 Keys (both locales): move `plotVerdict.operatorText` to `methodology.operatorText`; rename `subPixel.verdict` to `subPixel.category`; remove `plotVerdict.*`, `subPixel.verdictText`, `subPixel.verifyText`.

## 2. The coverage period's inline form

Globs: apps/web/src/utils/layerCatalog.ts, apps/web/src/utils/layerCatalog.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 After `grep -rn '"inline"\|Inline"' apps/web/src` shows no caller left, remove the `"inline"` form from `CoveragePeriodForm` and `coveragePeriodText`, the `fromInline` / `untilInline` / `unreportedInline` keys in both locales, and the `inline` rows of `layerCatalog.test.ts`. The other forms' tests stay green (regression guard; mutant: `--file apps/web/src/utils/layerCatalog.ts --find '"cell" | "standalone" | "labelled"' --replace '"cell" | "standalone"'` fails `tsc`, and `pnpm exec tsc --noEmit` is the check).

## 3. Sample reports

Files: apps/web/public/files/examples/es/ejemplo-reporte.pdf, apps/web/public/files/examples/en/example-report.pdf

- [x] 3.1 Manual (API with rasters + web + browser): regenerate both samples following `apps/web/public/files/examples/README.md` exactly (no satellite background; `NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL` at production's API from the `SAMPLE_REPORTS_API_URL` repository variable). Check: new cover (image with caption, logos, "ANÁLISIS N°", no index, no polygon count, no results box), header logos on every other page, footer with only the page number and the ID, no excluded section, no verdict card, "d MMM yyyy" dates.
- [x] 3.2 From `apps/web`: `SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" pnpm exec vitest run src/components/page/landing/sampleReports.test.ts` is green.

## 4. Checks

Files: openspec/changes/drop-plot-verdict/tasks.md

- [ ] 4.1 From `apps/web`: `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm run build`.
