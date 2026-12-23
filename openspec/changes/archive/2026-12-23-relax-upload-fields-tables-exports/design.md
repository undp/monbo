## Context

- **Upload list:** `FarmRowsTable` renders fixed Cultivo/Producción header cells (`apps/web/src/components/page/uploadData/FarmRowsTable.tsx:254-255`) and row cells (`:325-327`) for `FarmRow`s. Its phone card already drops empty values (`FarmRowCard.tsx:45`).
- **Validation results:** `ValidationResultsTable` declares fixed `cropType`/`production` columns (`ValidationResultsTable.tsx:309-323`). The card renders `["type", "cropType", "production", "area"]` through `columns.find(...)!` (`:505-520`), and `SEARCH_KEYS` includes `farm.cropType` (`:59`).
- **Farm details:** `FarmDetails` always adds a crop row (`FarmDetails.tsx:72-76`). `configurableFieldRows` skips `kind === "core"` (`apps/web/src/utils/farmFieldRows.ts:48`) and reads a builtin's value as region or else association (`:33`). Both are wrong once `documents` is core and the production fields are builtin.
- **Excel export:** `farmToTemplateRow` dereferences the period and copies `production`/`cropType` (`apps/web/src/utils/resultsExport.ts:91-118`). With `null` fields, `exportColumns` marks from `mandatoryCoreColumns("coordinates")` (`resultsExport.ts:73`), which `relax-upload-fields-web-upload` shrinks to the producer and the coordinates.
- **GeoJSON:** `getRowCommonDataAsObject` writes the production properties unconditionally (`apps/web/src/utils/download.ts:37-44`). The plan of `reportFieldPlan` gains the four fields in `relax-upload-fields-report`. `generateGeoJsonFarmsDataWithLayerAnalysis` uses it (`apps/web/src/utils/geojson.ts:86`).

## Goals / Non-Goals

**Goals:** no table, card, detail or export prints "null", "0" or "" for a missing value; columns appear only when they say something; the default configuration is unchanged.

**Non-Goals:** per-field table visibility settings.

## Decisions

### D1. Column visibility is data-driven, computed over all the farms of the table's source

`FarmRowsTable` computes `showCrop` and `showProduction` over its `rows`, the listed rows of every source (`FarmRowsTable.tsx:107-109`). `showProduction` uses the same `productionText` it renders (`:41-47`). `ValidationResultsTable` computes the same over `views`, every validated farm (`ValidationResultsTable.tsx:242-248`), not over the tab's `rows`, so the columns don't jump between tabs. The column objects are left out of `columns` when false. The card filters its attribute list to the columns present, which removes the `!` crash. `productionText` returns `""` for a null production, and the cell renders "—".

- *Rejected:* visibility from the country's fields. A field can be enabled while no farm declares it, and the user asked for "only when at least one farm has a value".

### D2. Farm details

`configurableFieldRows`:

- skips `field.kind === "core" && field.id !== "documents"`;
- skips the ids `productionDate`, `productionDateEnd`, `production` and `cropType`, which have no configurable row;
- reads documents by id whatever their kind.

`FarmDetails` adds the crop row only when `farm.cropType?.trim()`.

### D3. Exports

`farmToTemplateRow` writes `""` for a null period, quantity, unit or crop. `exportColumns(null, ...)` marks from `new Set(EXCEL_MANDATORY_HEADERS)` (`excel.ts:628-635`, already imported from `./excel` at `resultsExport.ts:18-22`) instead of `mandatoryCoreColumns`. Those are today's fixed marks, and the default fields give the same ones, which the existing test `resultsExport.test.ts:354-366` pins.

`getRowCommonDataAsObject` writes, through `reportFieldPlan`:

- `productionDate` (and `productionDateEnd` for a range) only when `plan.productionDate.inReport` and the period is non-null; the end only when `plan.productionDateEnd.inReport`;
- `production` + `productionQuantityUnit` only when `plan.production.inReport` and the quantity is a number;
- `cropType` only when `plan.cropType.inReport` and the crop is non-empty.

With `null` fields the plan puts everything in the report, so a full farm's feature is unchanged.

- *Rejected:* writing `""` for a missing value, as `region` does. Consumers such as TRACES read a string where a number is expected as 0 (`download.ts:34-35`), which is the sentinel-as-value bug.

### Data shape, API contract, cross-stack wiring

N/A: the change consumes `FarmData` and `ReportFieldPlan` as the earlier changes of the batch leave them; it adds no route or type.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/polygonsValidation/ValidationResultsTable.tsx` | `formatNumber` was once called without the language. The card's `columns.find(...)!` crashes when a column is left out. | PR #294; `ValidationResultsTable.tsx:505-506` |
| `components/page/uploadData/FarmRowsTable.tsx` | Virtualized rows (from 100) must keep `aria-rowcount` and the header in sync when a column is left out. | `FarmRowsTable.tsx:240-260` |
| `components/page/territorialAnalysis/FarmDetails.tsx` | With unbounded rows the farm list was once squashed to 0 px. | PR #254 A3 (fac2e30) |
| `utils/farmFieldRows.ts` | Skipping every `core` field would silently hide documents now that they are core. | `farmFieldRows.ts:48` |
| `utils/resultsExport.ts` | The EUDR tool read `Area` as 0 when it was a string. The fallback export's marks depend on `mandatoryCoreColumns`, which changes in this batch. | PR #187 (ea21765b); `resultsExport.ts:73` |
| `utils/download.ts` | The "Comentario" → "Justificación" rename broke download consumers. Property names must stay the ones the geo import reads, so an export uploads again. | PR #294; `download.ts:21-55` |
| Tests (`geojson.test.ts`, `resultsExport.test.ts`, `farmFieldRows.test.ts`, `FarmRowsTable.test.tsx`, `ValidationResultsTable.test.tsx`, `FarmDetails.test.tsx`) | The reserved-names checks (`resultsExport.test.ts` against `geoReservedNames.json`) must stay green. No property name changes. | `apps/api/app/modules/admin/fields.py:115-129` |

## Risks / Trade-offs

- [The column set changes with the data.] → It is the user's explicit choice. The search still covers the crop.

## Signal tracing

N/A: no signal between pipeline stages.
