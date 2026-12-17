Every tripwire names its mutant for `falsify.mjs` (`--find` / `--replace`, on the
post-change tree). A **fix tripwire** must be seen red on the pre-change tree before its
fix is applied; a **regression guard** is green pre-change and is falsified by its mutant.
Run the web commands from `apps/web`. Group 1 and group 2 write disjoint files.
Depends on the archived change `usage-page-country-filter-and-csv` (`UsageDownloads`).

## 1. The PDF document

Files: apps/web/src/utils/report/usage/usageReportPdf.tsx, apps/web/src/utils/report/usage/styles.ts, apps/web/src/utils/report/usage/render.ts, apps/web/src/utils/report/usage/usageReportPdf.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 Add the keys of design D6 to both `admin.json` files under `usage`.
- [x] 1.2 Tripwires first in `usageReportPdf.test.tsx`, laying the document out with `layoutPages` / `printedLines` (`src/test/pdfLayout.tsx`) and a fixture report (2 countries, CR and `unknown`, 3 weeks, non-zero figures); `generatedAt` fixed. Observe red pre-change (module missing):
  - English, all countries: lines include "Monbo usage", "All countries", the range in English, the totals (formatted with `en` separators, e.g. "1,234"), each funnel stage with its percentage, each step's successful/invalid/failed counts, a row per week, and a row per country with "Unknown country" and its share of sessions. Mutant: `--find "{country === null && (" --replace "{false && ("`.
  - Spanish, `country="CR"`: "Uso de Monbo", "Costa Rica", Spanish number format ("1.234"), no country table (no "Unknown country"/"País desconocido" line). Mutant: `--find 'new Intl.NumberFormat(language)' --replace 'new Intl.NumberFormat("en")'`.
  - Empty report (all zeros): the totals are 0, the average is "—", the empty line is printed, and no funnel or weekly rows. Mutant: `--find "const empty = report.totals.sessions === 0;" --replace "const empty = false;"`.
  - `usageReportFileName("2026-11-01", "2026-11-30", null)` is `monbo-usage_2026-11-01_2026-11-30.pdf`, with `"PE"` `…_PE.pdf`. Mutant: `--find '${country ? \`_${country}\` : ""}.pdf' --replace '.pdf'`.
- [x] 1.3 Implement design D1, D3 and D4: `styles.ts`, `usageReportPdf.tsx` (keep the literals `{country === null && (`, `new Intl.NumberFormat(language)` and `const empty = report.totals.sessions === 0;`), and `render.ts` (`registerReportFonts()` then `pdf(...).toBlob()`). Reuse `funnelStages`, `stepOutcomes`, `weeklySeries`, `downloaded` and the colour constants from `components/page/admin/usageChartData.ts`; fonts only Roboto 400/500/700.

## 2. The button

Files: apps/web/src/components/page/admin/UsageDownloads.tsx, apps/web/src/components/page/admin/UsageDownloads.test.tsx, apps/web/src/components/page/admin/AdminUsagePageContent.tsx, apps/web/src/components/page/admin/AdminUsagePageContent.test.tsx

- [x] 2.1 Tripwires first in `UsageDownloads.test.tsx` (mock `@/utils/report/usage/render` with `renderUsageReportPdf: vi.fn().mockResolvedValue(new Blob(["%PDF"]))`, mock `file-saver` and `@/api/usageEvents`). Observe red pre-change:
  - With `report` set, clicking "Download report (PDF)" calls `renderUsageReportPdf` with that report, the country and the UI language, and `saveAs(blob, "monbo-usage_<from>_<to>.pdf")`; `sendUsageEvent` is never called. Mutant: `--find "saveAs(blob, usageReportFileName(report.from, report.to, country));" --replace ""`.
  - With `report={null}` the button is disabled. Mutant: `--find "disabled={report === null || buildingPdf}" --replace "disabled={buildingPdf}"`.
  - A rejected render shows the `pdfError` alert and enables the button again.
- [x] 2.2 Implement design D2 and D5 in `UsageDownloads.tsx` (keep the literals above; the renderer imported only inside the click handler).
- [x] 2.3 In `AdminUsagePageContent.tsx`, pass `report={load.state === "loaded" ? load.report : null}` and `countryName` to `UsageDownloads`. In `AdminUsagePageContent.test.tsx`, add a test: while loading the PDF button is disabled, once loaded it is enabled.
- [x] 2.4 Run `pnpm exec vitest run src/utils/report src/components/page/admin src/locales src/config/typeScale.test.ts`, `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm run build` (the lazy import must build). Run every mutant above with `falsify.mjs` and record that each turns its test red and the tree is restored.
- [ ] 2.5 Manual check (layout quality is not automatable): with `pnpm dev` and an API with usage events, download the PDF for all countries and for one country, in both languages, and look at it.
