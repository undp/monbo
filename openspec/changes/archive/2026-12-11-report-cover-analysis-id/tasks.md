Groups 1, 2 and 3 write disjoint files. Group 3 runs the app and a browser: the orchestrator does it in its own thread, after groups 1 and 2, before the change's commit.

## 1. The cover and the label

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json, apps/web/src/content/documentation/es/limits.md

- [x] 1.1 `reportGeneration.json` (es): `traceability.analysisId` → "ID de análisis". Delete `coverPage.analysisNumber` from both `es` and `en`.
- [x] 1.2 `sections.tsx`: remove the ID `Text` from the top bar, and add it as the first child of the `coverBlock` View, before the title View: `${t("reportGeneration:traceability:analysisId").toUpperCase()} ${run.id}` with `styles.coverAnalysisId`.
- [x] 1.3 `styles.ts`: replace `coverAnalysisNumber` with `coverAnalysisId` (`fontSize: 9`, `fontWeight: 500`, `letterSpacing: 1.2`, `opacity: 0.8`, `marginBottom: 16`). `coverTopBar` keeps its position; drop `justifyContent: "space-between"` now that it holds only the logos.
- [x] 1.4 `limits.md:17`: "El ID del análisis" → "El ID de análisis".

## 2. Tests

Files: apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx

- [x] 2.1 Update the wording at `report.test.tsx:164, 219, 331, 1244, 1342, 1352, 1362, 1365-1367, 1528` and `reportAcceptance.test.tsx:289`: the cover reads `ID DE ANÁLISIS ${id}` (es) / `ANALYSIS ID ${id}` (en); the footer and subject read `ID de análisis: ${id}`. Rename the test "at the top right of the cover" to say "at the top left of the cover's navy block". Keep `expect(cover).not.toContain("ID de análisis:")` (the cover has no footer line).
- [x] 2.2 **Fix tripwire** (`report.test.tsx`, cover describe): the Spanish cover contains `ID DE ANÁLISIS ${RUN.id}` and does not contain "ANÁLISIS N°"; the English one contains `ANALYSIS ID ${RUN.id}` and not "ANALYSIS NO.". Every non-cover page contains `ID de análisis: ${RUN.id}`. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/locales/es/reportGeneration.json --find '"analysisId": "ID de análisis"' --replace '"analysisId": "ID del análisis"'`
- [x] 2.3 **Fix tripwire** (`report.test.tsx`, with `layoutPages` + `printedLines` like "keeps many associations clear of the title"): on page 1, the line that starts with "ID DE ANÁLISIS" has `top` at or below 46% of the A4 height (`0.46 * 841.89`) and `bottom` at or above the top of the "Reporte de análisis" line. Red before 1.2 (today it prints at about 28 pt).
  Mutant: `--file apps/web/src/utils/report/styles.ts --find 'top: "46%",' --replace 'top: "0%",'`
- [x] 2.4 **Regression guard**: the existing "keeps many associations clear of the title and the categories" still passes with the extra line (cover stays one page).
  Mutant: `--file apps/web/src/utils/report/styles.ts --find 'marginBottom: 16,' --replace 'marginBottom: 400,'` (`marginBottom: 16,` is unique in `styles.ts` today: the other values are 14, 10 and 12).
- [x] 2.5 Run `pnpm exec vitest run src/utils/report.test.tsx src/utils/reportAcceptance.test.tsx src/locales/locales.test.ts src/utils/documentation.test.ts` from `apps/web`. Done: green.

## 3. Sample reports (orchestrator, in a browser)

Files: apps/web/public/files/examples/es/ejemplo-reporte.pdf, apps/web/public/files/examples/en/example-report.pdf

Not testable automatically beyond `sampleReports.test.ts`: it needs the running app and a browser. Manual verification is part of the task.

- [x] 3.1 Follow `public/files/examples/README.md` → "Regenerating the sample report" for `es` and `en`: API without the Maps key; web with `NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION=1` and `NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL="${SAMPLE_REPORTS_API_URL}/download-geojson"`; Costa Rica, card 1's example, every layer, "Un PDF con todo".
- [x] 3.2 Check each sample: the cover shows "ID DE ANÁLISIS …" / "ANALYSIS ID …" on the navy block, top left; no farm map has a satellite photo; no page mentions Google Maps.
- [x] 3.3 Run `SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" pnpm exec vitest run src/components/page/landing/sampleReports.test.ts` from `apps/web`. Done: green, not skipped.

## Must not

- Touch `docs/` (`docs/onboarding.md` describes the cover: the documenter updates it).
- Generate a sample with the satellite background or with a `localhost` GeoJSON link.
