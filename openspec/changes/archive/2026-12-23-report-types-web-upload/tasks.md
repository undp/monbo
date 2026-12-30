Groups 1–3 write disjoint files. Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch` (CLAUDE.md); `api/farms.test.ts` stubs the global `fetch` because it tests the client itself, as it already does.

## 1. Sending the report

Files: apps/web/src/api/farms.ts

- [x] 1.1 Give `generateFarmsData` the `report: string | null` parameter and build the query per design D2. Update its comment.

## 2. Upload pages

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx

- [x] 2.1 In both pages, capture the chosen report, pass it and record it per D3, adding the new values to each `useCallback`'s dependencies. Write the record exactly as `setFarmsReportId(report);`.

## 3. The select

Files: apps/web/src/components/page/uploadData/ReportTypeSelect.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Create `ReportTypeSelect` per D1, with a doc comment. Write its guard exactly as `if (reports === null || reports.length <= 1) return null;`.
- [x] 3.2 Render it first in `FarmsUploadStep`'s `picker` (D1).
- [x] 3.3 Add `farmsUpload.reportType.label` in both locales: es «Tipo de informe», en "Report type".

## 4. Tests

Files: apps/web/src/api/farms.test.ts, apps/web/src/components/page/uploadData/ReportTypeSelect.test.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx

- [x] 4.1 `farms.test.ts`, **fix tripwire**: the URL carries `locale=es&report=organico` when both are given, and no `report` when it is `null`. Update the existing calls to pass `null`; they stay **regression guards** of the refusals. Mutant: `--file src/api/farms.ts --find 'params.set("report", report)' --replace 'void report' --test src/api/farms.test.ts`.
- [x] 4.2 `ReportTypeSelect.test.tsx` (new), **fix tripwires** for "The upload step offers the country's report types", with `renderWithData`:
  - nothing is rendered with one report and with `null`;
  - with EUDR and `organico`, the select is labelled «Tipo de informe», lists both names in order, shows EUDR's description, and choosing «Orgánico» calls `setSelectedReportId("organico")`;
  - in English, the label and the names are English.

  Mutant: `--file src/components/page/uploadData/ReportTypeSelect.tsx --find 'reports.length <= 1' --replace 'reports.length < 1' --test src/components/page/uploadData/ReportTypeSelect.test.tsx`.
- [x] 4.3 `TerritorialAnalysisUploadDataPageContent.test.tsx`, **fix tripwires** for "Uploads send the chosen report":
  - with `organico` chosen, `generateFarmsData` gets `"organico"` and `setFarmsReportId` is called with it after the farms arrive;
  - with reports `null`, it gets `null` and `setFarmsReportId(null)`;
  - when the flow restarted meanwhile, `setFarmsReportId` is not called.

  Mutant: `--file src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'setFarmsReportId(report);' --replace ';' --test src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx`. The existing tests (parse then layers, the confirmation, refusals) stay **regression guards**.
- [x] 4.4 `PolygonsValidationUploadDataPageContent.test.tsx`, **fix tripwire**: with `organico` chosen, `generateFarmsData` gets `"organico"` and `setFarmsReportId("organico")` is called. Mutant: the same `--find`/`--replace` as 4.3 on `src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx`, with this test file.
- [ ] 4.5 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
