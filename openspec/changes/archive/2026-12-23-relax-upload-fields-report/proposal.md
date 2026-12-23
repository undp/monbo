## Why

After `relax-upload-fields-api`, a farm's `cropType`, `production`, `productionQuantityUnit` and `productionPeriod` can be null, and a country can keep those fields out of the report. The PDF report still assumes they are always present and always printed:

- the farm sheet prints the crop, production and date cells unconditionally (`apps/web/src/utils/report/sections.tsx:539-554`);
- it compares `farm.productionPeriod.end` with each layer's coverage (`sections.tsx:683-689`, `apps/web/src/utils/productionCoverage.ts:25-40`);
- the summary counts `farm.productionPeriod.end > coverageEnd` (`apps/web/src/utils/reportSummary.ts:170-174`) and always prints a production block and column (`sections.tsx:897-940`, `:960-990`).

A null period would crash the PDF. Worse, a careless fallback such as an empty day would read as "the layer covers the production period", which is audit evidence that is silently wrong.

## What Changes

- The farm sheet prints the crop, production and production date cells only when their field is in the report. A null value prints "N/D" / "N/A", never 0. With `productionDateEnd` out of the report, the period prints its start day only.
- The coverage notice of a farm's sheet is computed only when the farm has a production period and `productionDate` is in the report, against the period's end as printed. Otherwise there is no coverage line at all.
- The summary drops its production block and column when `production` is out of the report. Its coverage lines count only polygons with a production period, and appear only when `productionDate` is in the report.
- `documents` is always in the report; the Documentation block depends only on the farm having documents.
- `reportSummary` takes the country's upload fields; its three callers pass them.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `category-report`: the farm sheet's production date, the coverage comparison, the report's upload-fields rules (crop, production, date and documents), and the summary.

## Impact

- Web: `utils/report/farmFields.ts`, `utils/report/sections.tsx`, `utils/report/summaryTable.ts`, `utils/reportSummary.ts`, `utils/productionCoverage.ts`, `utils/report.tsx`, `context/ReportContext.tsx`, `workers/reportPdf.worker.tsx`, and their tests.
- With `null` fields and with the default configuration, every page is unchanged. `reportAcceptance.test.tsx` must pass untouched.

## Non-goals

- The web results tables and the exports (`relax-upload-fields-tables-exports`).
- Per-country report types (a later demo variant).
- New report copy: "N/D" / "N/A" (`common:na`) is reused.
