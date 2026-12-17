## Context

Depends on `report-sheet-review-fixes` (its `categoryCoverage` in `utils/productionCoverage.ts`
and the per-category notice).

- `ReportDocument` (`apps/web/src/utils/report.tsx:86-205`) renders the cover
  (`:140-147`), then per farm its sheet and map pages (`:151-187`), the methodology and the
  scope pages. Its groups come from `reportLayerGroups` (`:66-84`).
- The worker (`apps/web/src/workers/reportPdf.worker.tsx`) renders a `complete` request as one
  document (`:135`) and a `perFarm` one as a ZIP of `report_farm_<id>.pdf` files (`:111`,
  `:137-141`). A large report is a ZIP job: `start` (`:167-185`) keeps what every PDF shares,
  `add` renders one farm with only its own results (`:204-224`), `finish` zips (`:193-202`).
  The protocol's `start` command is `reportPdfProtocol.ts:47-61`; `ReportContext` sends it from
  `runZipJob` (`context/ReportContext.tsx:434-444`) and sends each farm's results only
  (`farmResults`, `:197-204`). The worker never sees every farm's results in a large job.
- `ReportContext` runs on the main thread and imports no `@react-pdf` module (only the worker
  does: `workers/reportPdf.worker.tsx:1`, `:7-11`).
- The farm sheet computes each category's class with `classifyFarmInCategory` over
  `layerResult(...).resultClass` (`utils/report/sections.tsx:454-463`) and its chip label with
  the "only not assessable" rule (`sections.tsx:421-426`, `:621-628`). `layerResult`
  (`utils/layerCategories.ts:44-86`) returns `unknown` for a null value or an unknown category
  before it checks the pixel size, so `notAssessableAt` is non-null only for a value with a
  known category.
- `farm.production` is a required number and `farm.productionQuantityUnit` a required string
  (`apps/web/src/api/schema.d.ts:1400`, `:1403`); the sheet prints `N/D` for a falsy production
  (`sections.tsx:506-513`). `formatDeclaredNumber` prints up to 20 decimals
  (`utils/numbers.ts:20`, `:90-94`), so a naive float sum would print `0,30000000000000004`.

## Goals / Non-Goals

**Goals:**

- One summary, computed once, identical in the complete PDF, the preview, the separated ZIP and
  the large ZIP.
- The summary's per-category label for a polygon equals its sheet's category chip.
- A `null` value or a `-1` area never enters arithmetic or reads as a result: it is "Sin dato"
  or "No evaluable", counted in its own bucket.

**Non-Goals:**

- A per-polygon verdict column (removed from the PDF in December 2026, see
  `docs/onboarding.md` §2.2, "The PDF has no plot verdict"). The table shows per-category
  results only; the counts are the only cross-category aggregate, with their definition printed.
- Unit conversion of production. Comments in the summary. A summary in single-polygon PDFs or
  in each PDF of a ZIP. A summary in a large report's preview (it stays the first farm's PDF).

## Decisions

### D1. `utils/reportSummary.ts`: a pure, structured-cloneable model

No `@react-pdf` and no `t` (it runs on the main thread for the large job and in the worker):

```ts
export interface CategoryCell { resultClass: ResultClass; notAssessable: boolean }
export interface SummaryRow {
  farmId: string;
  producer: string | null;                       // "<producerId> / <producer>", either, or null
  production: { amount: number; unit: string } | null;  // null when not a positive finite number
  cells: CategoryCell[];                          // one per entry of `categories`, same order
}
export interface ProductionTotal { unit: string; amount: number }  // unit as first spelled
export interface SummaryCoverage {
  categoryId: string;
  incomplete: { coverageEnd: string; layerIds: number[]; farms: number }[];
  unknownLayerIds: number[];
}
export interface ReportSummary {
  farmCount: number;
  counts: { flagged: number; ok: number; unknown: number };  // sum === farmCount
  production: { totals: ProductionTotal[]; undeclared: number };
  categories: { categoryId: string | null; layerIds: number[] }[];  // the report's groups
  rows: SummaryRow[];
  coverage: SummaryCoverage[];
}
export const reportSummary = (
  farms: FarmData[], results: LayerAnalysisMapResults[], maps: MapData[], categories: LayerCategory[]
): ReportSummary
```

- **Groups:** the layers are `results` mapped to their `MapData` (throw on a missing map, as
  `reportLayerGroups` does at `report.tsx:72-74`), grouped by `groupLayersByCategory`
  (`utils/layerResults.ts:182-196`), so the orphan group (`category: null`) is a column too.
- **A layer's reading without `t`:** `resultClass = classifyResult(value, category ?
  categoryRule(category) : null, resultScale(farm, map))` and `notAssessableAt = value == null
  || category === null ? null : notAssessableAt(resultScale(farm, map))` — the same as
  `layerResult` (`layerCategories.ts:44-86`) without its labels.
- **`categoryCell(layers)`**, exported and shared with the sheet:
  `resultClass = classifyFarmInCategory(...)`; `notAssessable = resultClass === "unknown" &&
  layers.filter((l) => l.resultClass === "unknown").every((l) => l.notAssessableAt !== null)`
  — written with exactly `.every((l) => l.notAssessableAt !== null)` (the mutant targets it).
  `FarmSheetPage` replaces its `onlyNotAssessable` / `classifyFarmInCategory` lines
  (`sections.tsx:421-426`, `:461-463`) with `categoryCell(layers.map(({ result }) => result))`.
- **A polygon's bucket**, written exactly
  `const status = classes.includes("flagged") ? "flagged" : classes.every((c) => c === "ok") ? "ok" : "unknown";`
  where `classes` are its cells' `resultClass`. A report with no category (impossible: a report
  needs a layer) would read `ok` for `every` of an empty list; guard by construction, no branch.
- **Production:** a farm counts when `Number.isFinite(production) && production > 0`, else it is
  `undeclared` (same rule as the sheet's falsy check, plus NaN). Totals group by
  `unit.trim().toLowerCase()`, written exactly `const key = unit.trim().toLowerCase();`, keep
  the first spelling seen (trimmed), in order of first appearance; an empty unit is its own group
  printed without a unit. Sum with
  `Number(values.reduce((sum, value) => sum + value, 0).toPrecision(15))` in an exported
  `sumDeclared(values: number[])`, so `0.1 + 0.2` is `0.3`.
- **Coverage:** for each temporal category, group its layers with a valid `periodEnd` by that
  day, with exactly `(g) => g.coverageEnd === map.periodEnd` in the lookup; a group goes in
  `incomplete` when at least one farm's `productionPeriod.end` is after it, with `farms` = how
  many. Layers whose `periodEnd` is null or not a `yyyy-mm-dd` day go in `unknownLayerIds`. Days
  compare as text (as `productionCoverage.ts:30`). Categories with nothing to say are left out.

Alternative rejected: computing the summary inside the worker from the `add` commands. The
worker would have to keep every farm's row and order them across concurrent `add`s
(`FARMS_IN_WORKER = 2`, `ReportContext.tsx:168`), and a cancelled job would leave partial rows.
The model is small (strings and classes per farm), so the main thread computes it once.

### D2. Rendering

- `SummaryPage` in `utils/report/sections.tsx` (beside the other pages; uses its private
  `PageHeader`, `PageTitle`, `Footer`, `ResultChip`, `CategoryDot`, `TableRow`, `categoryName`):
  eyebrow `summary.eyebrow` ("Resumen" / "Summary"), title `summary.title` ("Resumen del
  análisis" / "Analysis summary"); a stats block (analysed, with findings, without findings,
  without data or not assessable) and a definitions line; "Producción total" with the totals
  joined by `" · "` (each `formatDeclaredNumber(amount, language)` plus the unit) and, when
  `undeclared > 0`, "(N polígonos sin producción declarada)"; `N/D` (`common:na`) when no total;
  the coverage lines; the table. Its header row is "Polígono", "Productor", "Producción" and one
  column per category (dot and name). Each cell is a `ResultChip` with the label of
  `categoryCellLabel(cell, category, t, language)`, a helper extracted from today's sheet logic
  (`sections.tsx:623-628`) and used by both the sheet and the summary. Rows are `wrap={false}`;
  the table may run over several pages, and its header is not repeated.
- Coverage lines in the summary, keys under `summary.coverage`:
  `incomplete_one/_other` (plural on `count` = farms) "{{category}}: cobertura incompleta en
  {{layers}}, hasta el {{coverageEnd}}; la producción de {{count}} de {{total}} polígonos
  termina después." / "{{category}}: incomplete coverage in {{layers}}, up to {{coverageEnd}};
  production ends later for {{count}} of {{total}} polygons."; `unknown` "{{category}}:
  cobertura no informada por la fuente en {{layers}}." / "{{category}}: coverage not reported by
  the source in {{layers}}.". `{{layers}}` follows `report-sheet-review-fixes` D1 ("las N capas"
  or the short labels joined).
- `ReportDocument` computes `reportSummary(farmsData, territorialAnalysisResults, mapsData,
  categories)` and renders `<SummaryPage>` right after the cover, guarded exactly by
  `{farmsData.length > 1 && (`.
- `SummaryDocument` (exported from `utils/report.tsx`): a `<Document>` with the same properties
  as `ReportDocument` (`report.tsx:131-139`) holding only `<SummaryPage>`. It takes `summary`,
  `maps`, `categories`, `t`, `language`, `run`.

### D3. ZIPs

- File name: `t("reportGeneration:summary.fileName")`, "00-resumen.pdf" / "00-summary.pdf"
  (sorts before `report_farm_*`). This breaks the "file names don't change by language" habit of
  `useReportDownload.tsx:11-14` on purpose: the user chose a localized name.
- `perFarm` (`worker.tsx:137-141`): after the farms, `if (request.farms.length > 1)` (written
  exactly so) adds the summary file, rendered with `SummaryDocument` from
  `reportSummary(request.farms, request.results, request.maps, request.categories)`.
- Large job: `start` gains `summary: ReportSummary | null`. `ReportContext.runZipJob` sends
  exactly `summary: s.farms.length > 1 ? reportSummary(s.farms, s.results, s.maps, s.categories) : null,`.
  The job keeps it; `finish` renders it and adds the file before generating, guarded exactly by
  `if (state.summary)`. A cancelled job never renders it. The progress card stays at N of N
  while the summary renders.

### D4. Locale keys (es / en, `reportGeneration.json`)

`summary.eyebrow`, `summary.title`, `summary.analysed`, `summary.flagged`, `summary.ok`,
`summary.unknown`, `summary.definitions`, `summary.production`, `summary.undeclared_one/_other`,
`summary.coverage.incomplete_one/_other`, `summary.coverage.unknown`, `summary.columns.polygon`,
`summary.columns.producer`, `summary.columns.production`, `summary.fileName`. Spanish texts:
"Polígonos analizados", "Con observaciones", "Sin observaciones", "Sin dato o no evaluables",
definitions "Con observaciones: al menos una categoría con observaciones. Sin observaciones:
ninguna categoría con observaciones. Sin dato o no evaluables: ninguna categoría con
observaciones y al menos una «Sin dato» o «No evaluable».", "Producción total",
"{{count}} polígono sin producción declarada" / "{{count}} polígonos sin producción declarada".
English mirrors them ("Polygons analysed", "With findings", "Without findings", "No data or not
assessable", "Total production", "polygon(s) without declared production").

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/reportSummary.ts` (new) | A `null` value or `-1` area leaking into a count or a sum; the class drifting from the sheet's chip. | CLAUDE.md invariant on `value: null`; `layerResults.ts:64-74` (the `-1` sentinel is only compared); D1 shares `categoryCell` with the sheet. |
| `utils/report/sections.tsx` | Replacing the sheet's class logic must keep every acceptance chip ("NO EVALUABLE" for F07 with GFW+TMF only, "SIN DATO" with IDEAM). | `reportAcceptance.test.tsx:188-215`; spec `category-report` "The report marks a farm smaller than a pixel as not assessable". |
| `utils/report/styles.ts` | None known; `utils/report/` is exempt from the type scale. | CLAUDE.md "Text uses only the six sizes … except the PDF report (`utils/report/`)". |
| `utils/report.tsx` | Inserting a page shifts page indexes; tests that read `pages[1]` as the first sheet break. | `report.test.tsx:325`, `:1487` read lengths only; `reportAcceptance.test.tsx:285-291` reads `pages[0]` and `pages.slice(1)` (the summary has the footer, so it stays green). |
| `workers/reportPdf.worker.tsx` | Rendering the summary after a cancel, or after `finish` started; adding it to a single-farm ZIP. | `worker.tsx:186-190` (cancel), `:221-222` (dropped farm). |
| `workers/reportPdfProtocol.ts` | Everything sent must be structured-cloneable: no `t`, no functions. | `reportPdfProtocol.ts:14-16`. |
| `context/ReportContext.tsx` | Must not import `@react-pdf` (main-thread bundle); the job must not hold more images. | `ReportContext.tsx:47-57`; spec `report-generation` "A large report's ZIP is built farm by farm". |
| `locales/{es,en}/reportGeneration.json` | Parity test; plurals need `_one/_other` in both. | `locales/locales.test.ts:49-50`. |
| `utils/reportAcceptance.test.tsx` | New summary case only; existing assertions must not change meaning. Regenerating `regressionResults.json` is out of scope. | CLAUDE.md "EUDR acceptance". |
| `utils/report.test.tsx`, `workers/reportPdf.worker.test.tsx`, `context/ReportContext.test.tsx` | Worker tests mock `pdf()` (`worker.test.tsx:24-27`): assert the ZIP's file names and the documents passed to `pdf()`, not PDF text. | `worker.test.tsx:69-72`. |

## Data shape / API contract / cross-stack wiring

- Data shape: `ReportSummary` (D1), browser-only, also posted to the worker in `start`.
- API contract: N/A — the API only produces images; nothing new is requested.
- Cross-stack wiring: N/A — web only. No new `NEXT_PUBLIC_*` variable.

## Signal tracing

N/A — no marker, verdict or state is emitted for another stage. (The summary's counts are
printed content, read by people, not by code.)

## Risks / Trade-offs

- [The counts read as a plot verdict, which the December 2026 redesign removed] → No per-row
  verdict; each bucket's definition is printed under the counts; the table shows the
  per-category results the sheets show. The user asked for these counts explicitly.
- [Huge large reports (thousands of rows) make a long summary PDF, rendered at `finish`] → It is
  text only; acceptable. Progress stays at N of N meanwhile.
- [Localized file name] → Deliberate (user decision); `monbo-report.pdf` and
  `report_farm_<id>.pdf` keep their names.

## Assumptions (minor details decided by default)

- Third bucket "Sin dato o no evaluables" (explicit treatment of non-computable results).
- The separated ZIP of a not-large report gets the summary too (it is also "a ZIP with one PDF
  per polygon"); a complete PDF of one polygon gets none.
- Production units group case-insensitively ("kg" = "KG"), printed with their first spelling;
  production `0`, negative or not finite counts as not declared.
- The table's columns: Polígono, Productor, Producción, then one per category; no comment
  column; the header row isn't repeated on continuation pages.
- The large report's preview stays the first farm's PDF, without the summary.
