## Context

The report asks `reportFieldPlan(uploadFields, language)` what to print (`apps/web/src/utils/report/farmFields.ts:58-78`). Today the plan only knows `region`, `association`, `documents` and the custom fields. Without fields every field counts as in the report (`farmFields.ts:62-68`, and `inReport` treats a missing field as in at `:45-47`).

On the farm sheet (`FarmSheetPage`, `apps/web/src/utils/report/sections.tsx:464-706`):

- crop, production and date are fixed `DataItem`s (`sections.tsx:539-554`), and production prints `t("common:na")` when it is falsy (`:544-549`);
- `CoverageNotes` (`sections.tsx:412-449`) gets `productionEnd={farm.productionPeriod.end}` (`:683-689`) and calls `categoryCoverage` (`apps/web/src/utils/productionCoverage.ts:59-82`), which prints an "unknown" line for a temporal layer without `periodEnd` whatever the farm (`:31`, `:68`).

`reportSummary` (`apps/web/src/utils/reportSummary.ts:89-195`) builds production rows, counting a non-positive amount as undeclared (`:100-102`), and coverage groups (`:150-182`). Its farm count dereferences `farm.productionPeriod.end` (`:172`). `SummaryPage` prints the production block and column unconditionally (`sections.tsx:897-940`, `:960-990`), with widths from `summaryTableLayout(categoryCount)`, whose `fixed` has three widths: id, producer, production (`apps/web/src/utils/report/summaryTable.ts:21-31`). `reportSummary` is called at `apps/web/src/utils/report.tsx:128-133`, `apps/web/src/context/ReportContext.tsx:459` and `apps/web/src/workers/reportPdf.worker.tsx:168-173`. All three have `uploadFields` in scope (`report.tsx:77`, `ReportContext.tsx:456`, `reportPdf.worker.tsx:154`).

## Goals / Non-Goals

**Goals:** nothing out of the report is printed; null never prints as 0 or as an empty cell; a missing date never produces a coverage comparison.

**Non-Goals:** changing what "declared production" means (a non-positive amount stays undeclared, `reportSummary.ts:100-102`).

## Decisions

### D1. The plan knows the four fields and the printed period

`ReportFieldPlan` gains `cropType`, `production`, `productionDate` and `productionDateEnd`, each `{ inReport: boolean }`, built with `inReport(findField(...))`. `documents` becomes `{ inReport: true }` always (core). Without fields, all of them are in the report.

`farmFields.ts` gains two helpers:

- `printedPeriod(farm, plan): { start: string; end: string } | null`: null when the farm has no period or `productionDate` is out of the report; `{start, end: start}` when `productionDateEnd` is out;
- `printedProductionEnd(farm, plan): string | null`: `printedPeriod(...)?.end ?? null`.

The sheet and the summary both use them, so they can't disagree.

- *Rejected:* computing the printed end in `sections.tsx`. The summary needs the same rule, and two copies drift (PR #283 flagged copied logic in this area).

### D2. `productionCoverage` / `categoryCoverage` take `productionEnd: string | null`

Both return `null` first thing when it is null, before the `temporal` check and the unknown-layer line. Write it exactly as `if (productionEnd === null) return null;`. `CoverageNotes` passes `printedProductionEnd(farm, plan)`.

- *Rejected:* passing `""`. It compares as `"" <= periodEnd`, which reads as "covered": the exact silent-wrong case the user ruled out.

### D3. The summary carries its own flags

`reportSummary(farms, results, maps, categories, uploadFields: UploadField[] | null = null)` builds the plan with `reportFieldPlan(uploadFields, "es")` (only the flags are used) and returns:

- `production: { inReport, totals, undeclared }`;
- `coverage` computed only when `plan.productionDate.inReport`, counting farms whose `printedProductionEnd` is non-null and after the group's end;
- an `unknownLayerIds` line only when at least one farm has a printed period.

`SummaryPage` reads `summary.production.inReport` to drop the block and the column. `summaryTableLayout(categoryCount, withProduction = true)` drops `fixed[2]` when false, and the category columns share the freed width. The serialized summary (`ReportContext.tsx:459`) stays plain data for the worker.

- *Rejected:* passing `uploadFields` to `SummaryPage`. `SummaryDocument` (`report.tsx:201-232`) renders the ZIP's summary from a prebuilt summary, so the flags must travel inside it.

### Data shape, API contract, cross-stack wiring

N/A for the API: the change consumes `FarmData` as `relax-upload-fields-api` left it. The web-internal `ReportSummary` type gains `production.inReport` (`reportSummary.ts:69-78`).

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `utils/report/sections.tsx` | PR #215 removed the "no production date" case when the period became mandatory, so the period is dereferenced unguarded. An unparseable date must print as written, not fail the PDF. | PR #215; `sections.tsx:553`, `:685`; 31a4dc18 |
| `utils/report/farmFields.ts` | The `inReport` fallback (`true` for a builtin missing from the list) was once untested. | PR #255; `farmFields.ts:45-47` |
| `utils/reportSummary.ts` | The summary's category definitions overlapped once, and logic was copied instead of shared. | PR #283; `reportSummary.ts:172` |
| `utils/productionCoverage.ts` | A null or empty end would silently read as "covered". | `productionCoverage.ts:32` (`productionEnd <= periodEnd` returns null = covered) |
| `utils/report/summaryTable.ts` | The densities are tuned for three fixed columns; dropping one must not shrink the id or producer widths. | `summaryTable.ts:21-31` |
| `utils/report.tsx`, `context/ReportContext.tsx`, `workers/reportPdf.worker.tsx` | The worker must not import `excel.ts` (`xlsx`/`exceljs` in the PDF worker), so the helpers stay in `report/farmFields.ts`. | PRs #255/#256 (b7c51a86, 83dabeeb) |
| `utils/reportAcceptance.test.tsx` (not touched) | The EUDR cases must keep their meaning. It must pass unchanged, with the regenerated `acceptanceUploadFields.json`. | CLAUDE.md, "EUDR acceptance" |
| Tests (`farmFields.test.ts`, `reportSummary.test.ts`, `productionCoverage.test.ts`, `reportFields.test.tsx`) | `reportFields.test.tsx` pins "documents out of the report" (`:269-279`), which becomes impossible. It changes with the behaviour. | cited line |

## Risks / Trade-offs

- [With `productionDateEnd` out of the report, a range prints as its start day.] → That is the admin's explicit choice. The coverage compares what is printed, so the sheet never states an end it doesn't show.
- [Removing the summary's production column changes the table's look for such countries.] → Only when `production` is out of the report. The default configuration is unchanged.

## Signal tracing

N/A: no signal between pipeline stages.
