Groups 1 and 2 write disjoint source files. Group 3 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Plan and coverage

Files: apps/web/src/utils/report/farmFields.ts, apps/web/src/utils/productionCoverage.ts, apps/web/src/utils/reportSummary.ts

- [x] 1.1 `farmFields.ts` (design D1): add `cropType`, `production`, `productionDate` and `productionDateEnd` to `ReportFieldPlan`, make `documents` always in the report, and add `printedPeriod` and `printedProductionEnd`. Write the date guard exactly as `if (!farm.productionPeriod || !plan.productionDate.inReport) return null;`.
- [x] 1.2 `productionCoverage.ts` (design D2): `productionCoverage` and `categoryCoverage` take `productionEnd: string | null`. Each returns `null` on null first, with the literal `if (productionEnd === null) return null;` in `categoryCoverage`.
- [x] 1.3 `reportSummary.ts` (design D3):
  - add the `uploadFields` parameter and `production.inReport`;
  - compute coverage only when `productionDate` is in the report, counting farms by `printedProductionEnd`;
  - emit `unknownLayerIds` only when some farm has a printed period.
  - Write the count as `farms.filter((farm) => { const end = printedProductionEnd(farm, plan); return end !== null && end > group.coverageEnd; })`.

## 2. Pages and callers

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/summaryTable.ts, apps/web/src/utils/report.tsx, apps/web/src/context/ReportContext.tsx, apps/web/src/workers/reportPdf.worker.tsx

- [x] 2.1 `sections.tsx`, farm sheet:
  - render the crop, production and production date `DataItem`s only when their plan entry is in the report;
  - print `t("common:na")` for a null crop, a null or non-positive production, or a null printed period;
  - format the period from `printedPeriod`;
  - pass `printedProductionEnd(farm, plan)` to `CoverageNotes` (its prop becomes `string | null`);
  - show the Documentation block whenever the farm has documents.
- [x] 2.2 `summaryTable.ts`: `summaryTableLayout(categoryCount, withProduction = true)` drops the third fixed width when false, and the category columns share it (design D3). In `SummaryPage`, use `summary.production.inReport` for the "Producción total" block, the production header and the production cell.
- [x] 2.3 Pass `uploadFields` to `reportSummary` at `report.tsx:128`, `ReportContext.tsx:459` and `reportPdf.worker.tsx:168`.

## 3. Tests

Files: apps/web/src/utils/report/farmFields.test.ts, apps/web/src/utils/productionCoverage.test.ts, apps/web/src/utils/reportSummary.test.ts, apps/web/src/utils/reportFields.test.tsx

- [x] 3.1 `productionCoverage.test.ts`: **fix tripwire** "a null production end gives no coverage, even for a layer without periodEnd", red before (type and behaviour). Mutant: `--file src/utils/productionCoverage.ts --find 'if (productionEnd === null) return null;' --replace ''`. The existing day-comparison tests stay unchanged (**regression guards**).
- [x] 3.2 `farmFields.test.ts`:
  - the plan of the four fields with default, null and out-of-report fields;
  - `printedPeriod` for a null period, `productionDate` out of the report, and `productionDateEnd` out of the report (start-only);
  - `documents` always in the report.
  - **Fix tripwires**. Mutant: `--file src/utils/report/farmFields.ts --find 'if (!farm.productionPeriod || !plan.productionDate.inReport) return null;' --replace 'if (!farm.productionPeriod) return null;'`.
- [x] 3.3 `reportSummary.test.ts`: the spec scenarios "Production kept out of the report" (`production.inReport` false), "No polygon with a production date" (no coverage entry) and "Some polygons without a production date" (2 de 3). **Fix tripwires**, red before. Mutant: `--file src/utils/reportSummary.ts --find 'return end !== null && end > group.coverageEnd;' --replace 'return (end ?? "9999-12-31") > group.coverageEnd;'`. Existing totals and coverage tests stay green (**regression guards**).
- [x] 3.4 `reportFields.test.tsx`, one rendered-PDF test per spec scenario:
  - "Crop and production kept out of the report";
  - "A crop type that wasn't declared" (N/D);
  - "No production period" (N/D);
  - "The end date kept out of the report" (start only);
  - "A farm without a production date" and "The production date kept out of the report" (no coverage line);
  - "Stored flags can't hide the documents" (replacing the test at `:269-279`).
  - The default-fields test (`:318`) stays unchanged. Done when these four files, `utils/report.test.tsx` and `utils/reportAcceptance.test.tsx` pass with `pnpm exec vitest run`.
