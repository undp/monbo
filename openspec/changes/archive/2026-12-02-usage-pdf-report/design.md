## Context

- The EUDR report is a `@react-pdf/renderer` document (`apps/web/src/utils/report.tsx:80`,
  `ReportDocument`) rendered to a Blob in a worker
  (`apps/web/src/workers/reportPdf.worker.tsx:1`, `:95` `.toBlob()`). Its fonts are
  registered once by `registerReportFonts()` (`utils/report.tsx:32-54`, Roboto from
  `public/fonts/roboto` through `assetUrl`), and its logo is
  `assetUrl("/images/Logo.png")` (`utils/report/sections.tsx:107`).
- `config/typeScale.test.ts` exempts `utils/report` from the six-size type scale
  (`:9`, `EXCLUDED = ["utils/report", "test"]`): PDF styles are in points, not UI
  sizes.
- `src/test/pdfLayout.tsx` lays a document out in jsdom with the report's fonts and
  returns every printed line (`layoutPages` `:27`, `printedLines` `:65`); images are
  not decoded, their boxes keep their style (`:30-32`). The EUDR report's tests use it
  (`utils/report.test.tsx:7`, `:496`).
- The usage page's figures come from `UsageReport`; the chart data helpers live in
  `components/page/admin/usageChartData.ts`: `funnelStages(totals)` (`:117-131`, with
  `percent` null without sessions), `stepOutcomes(totals)` (`:137-155`),
  `weeklySeries(weekly, metric)` (`:173`), `downloaded(block)` (`:33`),
  `FUNNEL_COLORS` (`:18`), `OUTCOME_COLORS` (`:21`).
- `UsageDownloads` (added by `usage-page-country-filter-and-csv`) holds the CSV
  button and gets `from`, `to`, `country`, `disabled`.
- Dates: `longFormatDateByLanguage(date, language)` (`utils/dates.ts:29-41`) reads a
  `YYYY-MM-DD` as a local calendar day.

## Goals / Non-Goals

**Goals:** a short, readable PDF of the screen's figures, in the UI language, with
simple charts and their numbers.

**Non-Goals:** see proposal.md.

## Decisions

### D1. Files under `utils/report/usage/`

- `utils/report/usage/usageReportPdf.tsx`: `UsageReportDocument` (the `Document`
  and its `Page`s) and `usageReportFileName(from, to, country)`.
- `utils/report/usage/styles.ts`: its `StyleSheet`.
- `utils/report/usage/render.ts`: `renderUsageReportPdf(props): Promise<Blob>` that
  calls `registerReportFonts()` and `pdf(<UsageReportDocument …/>).toBlob()`.

Inside `utils/report/` so the type-scale exemption applies without widening it.

- *Rejected: render in the EUDR worker.* The worker is built around the analysis
  report's images and cancellation (`workers/reportPdfClient`); a two-page document
  of text and boxes renders fast on the main thread.
- *Rejected: `window.print()` of the page.* Browser-dependent page breaks and an
  on-screen layout; the user chose a proper PDF.

### D2. Lazy load

`UsageDownloads` imports the renderer on click:
`const { renderUsageReportPdf } = await import("@/utils/report/usage/render");`,
so `@react-pdf/renderer` isn't added to the admin page's initial bundle.

### D3. Inputs: the loaded report, labels resolved by the caller

```ts
interface UsageReportPdfProps {
  report: UsageReport;            // the one on screen
  country: string | null;         // null = all countries
  countryName: (code: string) => string;
  t: TFunction;                   // the page's, so the UI language
  language: "es" | "en";
  generatedAt: Date;              // injected: tests freeze it
}
```

Numbers through `Intl.NumberFormat(language)` (integer, one decimal, percent with no
decimals), as the page does (`AdminUsagePageContent.tsx:110-122`). Dates through
`longFormatDateByLanguage`.

### D4. Content and charts (A4 portrait, Roboto, 30 pt padding)

1. **Header:** `Logo.png` (as in the EUDR report), title `admin:usage:pdf:title`,
   subtitle = country name or `admin:usage:country:all`, the range
   (`admin:usage:pdf:range`, "{{from}} – {{to}}"), and `admin:usage:pdf:generated`.
2. **Totals:** five boxes in a row, label + big number + detail line, reusing the
   tiles' keys (`admin:usage:tiles:*`).
3. **Funnel:** one row per `funnelStages` stage: label, a bar whose width is
   `percent`% of the track (`FUNNEL_COLORS`), count and percentage.
4. **Outcomes:** table step / successful / invalid input / failed from
   `stepOutcomes`, each row with a stacked bar (`OUTCOME_COLORS`) proportional to
   its own total; a step with total 0 shows no bar.
5. **Weekly:** vertical bars of `weeklySeries(weekly, "sessions")` scaled to the
   week max (no bar when the max is 0), the week start under each bar when there are
   at most 14 weeks (otherwise only the first and last), then a table week /
   sessions / analyses / reports downloaded. Up to 53 weeks fit on one page in a
   compact table; react-pdf breaks pages on its own (`wrap`), with the table header
   repeated (`fixed` header row).
6. **Countries** (only when `country === null`): the page's table columns plus
   "Share of sessions" (`row.sessions / Σ rows.sessions`), with `unknown` as
   "Unknown country".
7. **Notes:** `admin:usage:subtitle`'s sessions sentence, the shares subtitle's
   "counts in each" sentence and `admin:usage:outcomes:subtitle`, as small text.

All bars are `View`s with percentage widths/heights: no `Svg`, nothing to decode,
and `pdfLayout` sees their text.

With `totals.sessions === 0` and no events at all, sections 3–6 are replaced by one
line, `admin:usage:pdf:empty` ("There is no usage in this range.").

### D5. The button

`UsageDownloads` gets `report: UsageReport | null` (the page passes `load.report` when
`load.state === "loaded"`, else `null`) and `countryName`. A second outlined button,
"Download report (PDF)", disabled while `report === null || buildingPdf`. On click:
lazy import, `renderUsageReportPdf(...)`, `saveAs(blob, usageReportFileName(...))`;
an error shows `admin:usage:downloads:pdfError` and logs it with `console.error`. No
`sendUsageEvent` call.

File name: `monbo-usage_${from}_${to}${country ? `_${country}` : ""}.pdf`, `from`/`to`
from `report.from`/`report.to` (what the PDF shows).

### D6. Copy (both locales, `admin.json` → `usage`)

| Key | es | en |
|---|---|---|
| `downloads.pdf` | Descargar informe (PDF) | Download report (PDF) |
| `downloads.pdfError` | No se pudo generar el informe. Intenta de nuevo. | The report couldn't be built. Try again. |
| `pdf.title` | Uso de Monbo | Monbo usage |
| `pdf.range` | Del {{from}} al {{to}} | From {{from}} to {{to}} |
| `pdf.generated` | Generado el {{date}} | Generated on {{date}} |
| `pdf.totals` | Totales | Totals |
| `pdf.weeklySessions` | Sesiones por semana | Sessions per week |
| `pdf.week` | Semana del | Week of |
| `pdf.shareOfSessions` | Parte de las sesiones | Share of sessions |
| `pdf.notes` | Notas | Notes |
| `pdf.empty` | No hay uso en este rango. | There is no usage in this range. |

Other labels reuse the page's existing keys (tiles, funnel, outcomes, steps,
countries, sources, weekly).

## API contract

N/A: no API call; the PDF uses the loaded `UsageReport`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/report/usage/*` (new) | A missing font face fails the whole render; text styles must use the registered Roboto weights (400/500/700). | `utils/report.tsx:28-54` |
| `utils/report/usage/*` (new) | Placing the files outside `utils/report/` fails the type-scale test on PDF point sizes. | `config/typeScale.test.ts:9` |
| `components/page/admin/UsageDownloads.tsx` | Importing `@react-pdf/renderer` at module level pulls it into the admin bundle. | D2 |
| `components/page/admin/AdminUsagePageContent.tsx` | Passing a report of a stale key would print figures that don't match the screen; pass only `load.report` (already keyed). | `AdminUsagePageContent.tsx:88-90` |
| `locales/{es,en}/admin.json` | Parity. | `src/locales/locales.test.ts` |

## Signal tracing

N/A: no signal between stages. The PDF deliberately records no usage event.

## Risks / Trade-offs

- [Long ranges make the weekly table long] → Page breaks are automatic; 53 rows at
  most.
- [Simple bars are less rich than the page's charts] → Each bar carries its number;
  the user asked for simple charts and allowed tables.
