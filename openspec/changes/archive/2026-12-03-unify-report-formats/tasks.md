Web only. Groups 1 and 2 write disjoint source files. Tripwires run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"` and the
`--find`/`--replace` pairs below (each `--find` occurs once in its file). Fix tripwires must be seen
red against the pre-change tree before the fix.

The sample PDFs are regenerated once, at the end of `drop-plot-verdict`, the last change of the
batch.

## 1. Dates

Globs: apps/web/src/utils/dates.ts, apps/web/src/utils/dates.test.ts, apps/web/src/utils/productionCoverage.ts, apps/web/src/utils/productionCoverage.test.ts, apps/web/src/utils/excelTemplates.test.ts

- [x] 1.1 Fix tripwire first, in `dates.test.ts`: `formatReportDate("2025-01-15", "es")` is "15 ene 2025" and `"en"` is "15 Jan 2025" in every zone of `TIME_ZONES`; "15/01/2025" stays as written; `formatProductionPeriod` reads "15 ene 2025" / "1 ene 2024 a 30 jun 2024" / "1 Jan 2024 to 30 Jun 2024"; `analysisDateTimeByLanguage("2026-12-02T14:05:00Z", …)` in `America/Bogota` reads "2 dic 2026, 09:05 (UTC-05:00)" / "2 Dec 2026, 09:05 (UTC-05:00)". See it red pre-change. Mutant: `--file apps/web/src/utils/dates.ts --find '"d MMM yyyy"' --replace '"dd-MM-yyyy"'` (the pattern constant used by `formatReportDate`).
- [x] 1.2 Implement design decisions 1–2 in `dates.ts`: rename `shortFormatDateByLanguage` to `formatReportDate` with one pattern constant for both languages; new pattern for `analysisDateTimeByLanguage`. Keep `longFormatDateByLanguage` (usage report).
- [x] 1.3 Fix tripwire first, in `productionCoverage.test.ts`: the incomplete line reads "31 dic 2023" and "15 jun 2025" ("31 Dec 2023", "15 Jun 2025" in English). See it red pre-change; it turns green with 1.2 once `productionCoverage.ts` calls `formatReportDate`. Mutant: `--file apps/web/src/utils/productionCoverage.ts --find 'coverageEnd: formatReportDate(coverage.coverageEnd, language)' --replace 'coverageEnd: coverage.coverageEnd'`.
- [x] 1.4 Update `excelTemplates.test.ts:7,185` to the renamed helper and its expected strings (same day, new format).

## 2. Numbers and the report's pages

Globs: apps/web/src/utils/numbers.ts, apps/web/src/utils/numbers.test.ts, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx

- [x] 2.1 Fix tripwire first, in `numbers.test.ts`: `formatDeclaredNumber(960.5, "es")` is "960,5", `(960.5, "en")` "960.5", `(1960.25, "es")` "1.960,25", `(1960.25, "en")` "1,960.25", `(1960.123456, "es")` "1.960,123456", `(1000, "es")` "1.000". See it red pre-change (the function doesn't exist). Mutant: `--file apps/web/src/utils/numbers.ts --find 'maximumFractionDigits: 20' --replace 'maximumFractionDigits: 2'` turns the 6-decimal case red.
- [x] 2.2 Fix tripwire first, in `report.test.tsx`: a farm with `production: 960.5` and unit "kg" reads "960,5 kg" in Spanish and "960.5 kg" in English, and 1960.25 reads "1.960,25 kg" / "1,960.25 kg". See it red pre-change. Mutant: `--file apps/web/src/utils/report/sections.tsx --find 'formatDeclaredNumber(farm.production, language)' --replace 'farm.production'`.
- [x] 2.3 Fix tripwire first, in `report.test.tsx`: a Spanish report whose farm produced on 2025-02-14, with a layer released on 2024-04-15, prints "14 feb 2025" on the sheet, "15 abr 2024" on the scope page and the analysis date as "d MMM yyyy, HH:mm (UTC…)" on the cover, and no page matches `/\b\d{2}-\d{2}-\d{4}\b/` or "de abril de"; the English one prints "14 Feb 2025" and "15 Apr 2024". See it red pre-change. Mutant: `--file apps/web/src/utils/report/sections.tsx --find 'formatReportDate(map.datasetReleaseDate, language)' --replace 'longFormatDateByLanguage(map.datasetReleaseDate, language)'`.
- [x] 2.4 Implement design decisions 3–4 in `sections.tsx` and `numbers.ts`: `formatDeclaredNumber` for production; `formatReportDate` for the release date. Grep `sections.tsx` for any other raw number or date and format it the same way.
- [x] 2.5 Update the existing assertions whose wording changes, not their meaning: `report.test.tsx` (`describe("a farm's production period")` at `:719-750`, the coverage line at `:751-831`, the release date at the scope tests near the end), `reportAcceptance.test.tsx` (any "dd-MM-yyyy" day). The acceptance cases keep their meaning.

## 3. Checks

Files: openspec/changes/unify-report-formats/tasks.md

- [ ] 3.1 From `apps/web`: `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm run build`.
