## Context

The report formats its values in several places:

- production quantity: raw, `${farm.production} ${unit}` (`apps/web/src/utils/report/sections.tsx:629-635`),
  with `production: number` (`apps/web/src/api/schema.d.ts:1169`) — "960.5 kg" in Spanish;
- area: `parsePolygonArea` → `formatNumber` with `es-CL` / `en-US` (`utils/polygons.ts:13-23`,
  `utils/numbers.ts:9-12,72-84`) — "4,12 ha";
- production day and range: `formatProductionPeriod` → `shortFormatDateByLanguage`,
  `dd-MM-yyyy` / `yyyy-MM-dd` (`utils/dates.ts:14-35`);
- the coverage line's days: `shortFormatDateByLanguage` (`utils/productionCoverage.ts:41-52`);
- dataset release date: `longFormatDateByLanguage`, "15 de abril de 2024" / "April 15th, 2024"
  (`utils/dates.ts:37-49`, `sections.tsx:1152-1155`);
- analysis date: `analysisDateTimeByLanguage`, "02 de diciembre de 2026, 14:30 (UTC-05:00)"
  (`utils/dates.ts:51-61`, `sections.tsx:281-284`).

`shortFormatDateByLanguage` has no caller outside the report and tests
(`grep -rn shortFormatDateByLanguage apps/web/src`: `dates.ts`, `productionCoverage.ts`, their tests,
`excelTemplates.test.ts:185`). `longFormatDateByLanguage` is also used by the admin's usage report
(`utils/report/usage/usageReportPdf.tsx:178-184,309`). The Excel/GeoJSON export writes ISO days and
the raw quantity (`utils/resultsExport.ts:62-68`).

## Goals / Non-Goals

**Goals:**
- One number style and one date format across the whole PDF report, per language.

**Non-Goals:**
- The Excel and GeoJSON exports: they are data, read back by spreadsheets and GIS tools and
  re-uploadable; ISO days and raw numbers are the right format there.
- The admin's usage report (`usageReportPdf.tsx`) keeps `longFormatDateByLanguage`.
- The web UI's tables and cards.
- Coverage periods ("2021–2023") and percentages (already localized by `formatFindingPercentage`).

## Decisions

1. **Date format "d MMM yyyy" in both languages** (`date-fns`, `es` / `enUS` locales): "15 ene 2025",
   "15 Jan 2025". It matches the user's reference report ("30 oct 2026"), it is unambiguous for
   readers of either language (no day/month swap), and it is short enough for the cover's data row.
   Alternatives rejected: `dd-MM-yyyy` everywhere (ambiguous in English), long dates everywhere
   ("15 de enero de 2025" is too long for the cover row and the coverage line).
   Checked: date-fns prints `ene, feb, …, dic` in Spanish and `Jan, …, Dec` in English for `MMM`.
2. **Rename, not add:** `shortFormatDateByLanguage` becomes `formatReportDate(date, language)` with
   the new pattern and the same calendar-day reading and as-written fallback (`dates.ts:7-22`), so no
   report caller is left on the old format. `formatProductionPeriod` and `productionCoverageText` use
   it. The scope page's release date switches from `longFormatDateByLanguage` to it.
   `analysisDateTimeByLanguage` becomes "d MMM yyyy', 'HH:mm '(UTC'xxx')'".
3. **Production quantity: `formatDeclaredNumber(value, language)`** in `utils/numbers.ts`,
   `Intl.NumberFormat` with the language's locale and `maximumFractionDigits: 20`, so it prints the
   shortest exact form of the uploaded value ("960,5", "1.960,123456") — the value the user declared,
   never rounded. Checked in Node: `es-CL` with 20 digits prints 960.5 as "960,5" and 0.1 as "0,1".
4. **Audit the rest of `sections.tsx`** for any other number or date printed raw (`${…}` with a number,
   `toString`, `toFixed`); the tasks list the known ones, and the coder fixes any other in the same way.

API contract, data shape, cross-stack wiring: N/A — web only.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/dates.ts` | A `yyyy-mm-dd` day read as UTC midnight shows the day before west of UTC. | `dates.ts:5-12`; `dates.test.ts` runs in several zones |
| `utils/dates.ts` | A date typed in another format must be shown as written, not fail the report. | `dates.ts:20-21`, `dates.test.ts:21` |
| `utils/productionCoverage.ts` | The line must not change any result or count. | `category-report` spec, "The verdict is unchanged" |
| `utils/numbers.ts` | `Intl.NumberFormat` throws above 20 fraction digits in older engines. | `numbers.ts:14-17` |
| `utils/report/sections.tsx` | `-1` area must never print as a value (unchanged here). | `sections.tsx:396-400` |
| `utils/reportAcceptance.test.tsx` | Text assertions with old dates change wording, not meaning. | `grep -n "\d\d-\d\d-20" reportAcceptance.test.tsx` |
| `utils/excelTemplates.test.ts` | Uses the renamed helper to read a day; its meaning (the day loaded) must not change. | `excelTemplates.test.ts:183-186` |

## Signal tracing

N/A — no marker, state or verdict is introduced.

## Risks / Trade-offs

- [A reader used to "dd-MM-yyyy" sees "14 feb 2025"] → the month name removes the day/month
  ambiguity; the user asked for one format.
