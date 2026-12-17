Requires `report-auto-preview` applied (the README describes its page). Groups 1, 2 and 3
write disjoint files. Group 3 is a **manual step of the orchestrator**, not the coder's: it
needs the API and the web running with Git LFS rasters. The coder leaves its boxes unticked and
says so in its report. FT = fix tripwire (observe red before the fix), RG = regression guard
(falsify on the post-change tree with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`).
Run web tests from `apps/web` with `pnpm exec vitest run <path>`.

## 1. File type first, one "Descargar"

Files: apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 FT, test first in `DownloadFormatModal.test.tsx` (keep its mocks of `useReportDownload` and `useGeoJsonDownload`, `:22-23`): for several polygons, the radio group "Tipo de archivo" has "PDF" (checked) and "GeoJSON"; the group "Opciones del PDF" has the two split cards; there is exactly one button "Descargar" and none named "Descargar PDF" / "Descargar GeoJSON". Choosing "GeoJSON" removes the "Opciones del PDF" group; "Descargar" then calls the GeoJSON download once, no PDF download, and `handleClose`. Red pre-change.
- [x] 1.2 Implement design D1 (PDF block under exactly `{fileType === "pdf" && (`; the button's handler exactly `fileType === "geojson" ? onDownloadGeoJson() : onDownloadPdf()`; the file type reset to PDF on opening), add the D1 keys and remove `downloadFormatModal.downloadPdf`, `downloadFormatModal.downloadGeoJson` and `buttons.downloadZip` in es and en. Green. Mutants (each `--test apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx`): `--file apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx --find "{fileType === \"pdf\" && (" --replace "{true && ("` → red; `--find "fileType === \"geojson\" ? onDownloadGeoJson() : onDownloadPdf()" --replace "onDownloadPdf()"` → red.
- [x] 1.3 Rewrite the existing cases to the new dialog, keeping what each proves: the first split card chosen and "Un PDF con todo" downloading the complete report (`:117-136`); "Un PDF por polígono" downloading the ZIP (`:138-146`); arrow keys moving choice and focus, now in both groups (the down arrow on "PDF" chooses and focuses "GeoJSON"); one polygon has no split choice (`:161-169`); a large report shows only the ZIP card with its reason and "Descargar" closes the dialog and calls `onDownloadLargeReport` (`:171-207`); the GeoJSON carries a ticked polygon's comment (`:209-218`). Add: reopening the dialog after choosing "GeoJSON" starts on "PDF". RG: all green.
- [x] 1.4 From `apps/web`: `pnpm exec vitest run src/components/page/reportGeneration src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint` pass.

## 2. The sample reports' README

Files: apps/web/public/files/examples/README.md

- [x] 2.1 Replace step 5 of "Regenerating the sample report" with design D2's wording (the preview renders on entry; "Descargar reporte" → "PDF" → "Un PDF con todo" → "Descargar"), and in step 7 add: "page 2 is the summary". Done when the README names no "Generar vista previa" and no "Descargar PDF" (Markdown only; checked by reading).

## 3. Regenerate the sample reports (manual, orchestrator)

Files: apps/web/public/files/examples/es/ejemplo-reporte.pdf, apps/web/public/files/examples/en/example-report.pdf

- [ ] 3.1 MANUAL (orchestrator, not the coder): after changes `report-sheet-review-fixes`, `report-summary-page`, `report-auto-preview` and this one are applied, follow `apps/web/public/files/examples/README.md` for both languages with headless Playwright, the API and the web on their own ports (the user's dev servers hold 3000/8000), the API without the Maps key and the web with the satellite limit below 5. Automated verification is impossible here: it needs the running app, the LFS rasters and the production API URL. Manual verification: by eye, page 2 is the summary (5 polygons, counts, production, one row per polygon); the sheets read "Polígono <ID>", have one coverage line per category, and no "No disponible"; no map page has a satellite photo nor a coverage line.
- [ ] 3.2 MANUAL (orchestrator): from `apps/web`, `SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" pnpm exec vitest run src/components/page/landing/sampleReports.test.ts` passes on the new PDFs (properties, one https GeoJSON link per sample farm, no local link).
