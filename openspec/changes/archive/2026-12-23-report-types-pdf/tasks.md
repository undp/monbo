Groups 1–3 write disjoint files. Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch`. The numeric baseline and the regression fixtures are not touched.

## 1. Report context

Files: apps/web/src/context/ReportContext.tsx

- [x] 1.1 Take the fields and the report from `useFarmsReport()` and add `reportName` to `Selection`, its key and every worker call (design D1, D2).

## 2. Worker

Files: apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx

- [x] 2.1 Add `reportName` to the render request and the ZIP's `start` command, with comments, and pass it through the worker to `Report` and `SummaryDocument` (D2). In the ZIP job's state, write it exactly as `reportName: command.reportName,` next to `uploadFields: command.uploadFields,` (`reportPdf.worker.tsx:221`).

## 3. The PDF

Files: apps/web/src/utils/report.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 3.1 Add the `pdfTitle(t, reportName)` helper and use it in both documents (D3). Write its join exactly as `` `${title} — ${reportName}` ``.
- [x] 3.2 Pass `reportName` to `CoverPage` and add its row first in `details` (D3), written exactly as `[t("reportGeneration:traceability:reportType"), reportName],`.
- [x] 3.3 Add `traceability.reportType` in both locales.

## 4. Tests

Files: apps/web/src/context/ReportContext.test.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/workers/reportPdf.worker.test.tsx

- [x] 4.1 `report.test.tsx`, **fix tripwires** for "Report type on the cover" and "Title with the report type": rendered with `reportName: "Orgánico"`, the cover's text has «Tipo de informe» then «Orgánico», and the document title is "Reporte de análisis territorial — Orgánico"; `SummaryDocument` has the same title. Mutants: `--file src/utils/report/sections.tsx --find '[t("reportGeneration:traceability:reportType"), reportName],' --replace '' --test src/utils/report.test.tsx`, and `--file src/utils/report.tsx --find '`${title} — ${reportName}`' --replace 'title' --test src/utils/report.test.tsx`.
- [x] 4.2 `report.test.tsx`, **regression guard** for "Reports unknown": without `reportName`, the cover has no «Tipo de informe» and the title is "Reporte de análisis territorial". `reportAcceptance.test.tsx` stays unchanged and green (**regression guard**: the EUDR cases print as before).
- [x] 4.3 `ReportContext.test.tsx`, **fix tripwires**: with reports EUDR and `organico`, `farmsReportId: "organico"` and `selectedReportId: "eudr"`, the worker's render request carries `organico`'s fields and `reportName` «Orgánico» (in English, "Organic"). Mutant: `--file src/context/ReportContext.tsx --find 'import { useFarmsReport } from "@/hooks/useFarmsReport";' --replace 'import { useUploadReports as useFarmsReport } from "@/hooks/useUploadReports";' --test src/context/ReportContext.test.tsx` (write the import exactly so; the chosen report's shape differs, so the request must then carry EUDR or nothing, and the test must fail).
- [x] 4.4 `reportPdf.worker.test.tsx`, **fix tripwire**: a ZIP started with `reportName: "Orgánico"` produces a summary PDF and farm PDFs whose title ends in " — Orgánico". Mutant: `--file src/workers/reportPdf.worker.tsx --find 'reportName: command.reportName,' --replace 'reportName: null,' --test src/workers/reportPdf.worker.test.tsx`.
- [ ] 4.5 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
