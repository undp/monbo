Group 1 writes production files. Group 2 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch`.

## 1. Results read the farms' report

Files: apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx, apps/web/src/components/page/polygonsValidation/DownloadPageData.tsx, apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx

- [x] 1.1 In each, replace `useUploadFields()` with `useFarmsReport()` per design D1, writing it exactly as `const { fields } = useFarmsReport();` with the import exactly `import { useFarmsReport } from "@/hooks/useFarmsReport";`, and drop the unused `useUploadFields` import.

## 2. Tests

Files: apps/web/src/test/factories.ts, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx, apps/web/src/components/page/polygonsValidation/DownloadPageData.test.tsx, apps/web/src/components/page/territorialAnalysis/DownloadPageData.test.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx

- [x] 2.1 Add `makeReport` (D2). Switch the four tests' `uploadFields` overrides to `uploadReports: [makeReport({ fields })]`. Their existing assertions (custom columns and properties, the default fallback) stay **regression guards**.
- [x] 2.2 `FarmDetails.test.tsx`, **fix tripwire** for "A report chosen after the analysis": with reports EUDR and `organico` (a custom field `cert_org` in the report), `farmsReportId: "organico"` and `selectedReportId: "eudr"`, and `uploadFields` set to EUDR's fields, the details show `cert_org`'s row. Mutant (the chosen report's fields in its place): `--file src/components/page/territorialAnalysis/FarmDetails.tsx --find 'import { useFarmsReport } from "@/hooks/useFarmsReport";' --replace 'import { useUploadFields as useFarmsReport } from "@/hooks/useUploadFields";' --test src/components/page/territorialAnalysis/FarmDetails.test.tsx`.
- [x] 2.3 `territorialAnalysis/DownloadPageData.test.tsx`, **fix tripwire**: the same setup, and the GeoJSON export carries `cert_org`. Mutant: the same replacement on `src/components/page/territorialAnalysis/DownloadPageData.tsx` with this test.
- [x] 2.4 `DownloadFormatModal.test.tsx`, **fix tripwire**: the same setup, and the report's GeoJSON carries `cert_org`. Mutant: the same replacement on `src/components/page/reportGeneration/DownloadFormatModal.tsx` with this test.
- [x] 2.5 `FarmDetails.test.tsx`, **fix tripwire** for "The report is gone": `farmsReportId: "sello"`, absent from the reports, gives the default rows (no custom row).
- [ ] 2.6 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
