Tripwires: run each mutant with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`.
The `--find` strings name the code shape design.md prescribes; if prettier wraps the final text
differently, adapt the `--find` to the final text with the same minimal edit. A **fix tripwire**
must be seen red on the pre-change tree (write the test first); a **regression guard** is green
before and is falsified by its mutant on the final tree.

Groups 1 and 2 write disjoint source files; group 3 depends on the signatures of 1 and 2.

## 1. Excel exports by the country's template

Files: apps/web/src/utils/resultsExport.ts, apps/web/src/utils/resultsExport.test.ts

- [x] 1.1 Write the tests first in `utils/resultsExport.test.ts` (both locales where the test is per locale), with a `fieldsWith(...)` helper over `defaultUploadFields` (`src/test/uploadFields.ts`) that inserts or edits fields:
  - **R1 regression guard** — replace the "export header rows" test: `exportTemplateRows(exportColumns(defaultUploadFields, t, locale), t, locale)` equals the static template's rows 1–3, and `farmToTemplateRow(farm, exportColumns(defaultUploadFields, …))` equals `farmToTemplateRow(farm, exportColumns(null, …))` for the polygon and point farms. Mutant: `--find 'templateColumns(fields, "coordinates"' --replace 'templateColumns(fields, "geo"'`.
  - **R2 regression guard** — `exportColumns(null, …)` gives today's 19 columns: keys equal `TEMPLATE_COLUMNS`, no custom column. Mutant: `--find 'TEMPLATE_COLUMNS.map(' --replace 'TEMPLATE_COLUMNS.slice(1).map('` (in `exportColumns`' fixed path).
  - **F1 fix tripwire** — round trip of a required custom text field `cert_rfa` ("Certificación RFA"/"RFA certification"): farms with `attributes: { cert_rfa: "RA-123" }` exported by `buildPolygonValidationSheets` and by `buildLayerSheets` with those fields, then uploaded with `loadExcelFileFarmsData(..., { fields })`, give `errorMessages: []`, `fileErrors: []` and `attributes: { cert_rfa: "RA-123" }`. Mutant: `--find 'farm.attributes[column.key] ?? ""' --replace '""'`.
  - **F2 fix tripwire** — a custom field enabled but `inReport: false` placed between the producer and the production date has a column headed by its label at that position, holding the farm's value. Mutant: `--find 'fields ? templateColumns(' --replace 'null ? templateColumns('`.
  - **F3 fix tripwire** — with the region disabled, no column maps to `region` (`getHeaderKey` over row 2) and the farm row has one cell fewer; with the crop type moved before the producer and the association relabelled "Cooperativa", the columns follow that order and the association is headed "Cooperativa". Same mutant as F2.
  - **F4 fix tripwire** — number (1234.5) and date (`2024-03-15`) custom fields round-trip across languages (export in `es`, upload in `en`, and the reverse) with no errors and the same `attributes`; the number cell is numeric. Mutant: `--find 'farm.attributes[column.key] ?? ""' --replace 'String(farm.attributes[column.key] ?? "")'`.
  - **F5 fix tripwire** — with one custom column, the inconsistencies sheet merges the overlap percentage in column `columns.length + 1` under "Porcentaje de Traslape"/"Overlap Percentage", and the validation result sits right after the template's columns. Mutant: `--find 'columns.length + 1' --replace 'TEMPLATE_COLUMNS.length + 1'`.
  - Update the existing calls in this file to the new signatures, passing `defaultUploadFields` (or `null` where the test is about the fallback); the existing round-trip, layer-column and too-large tests keep their assertions.
- [x] 1.2 Add `exportColumns(fields, t, language)` (design decision 1), change `exportTemplateRows(columns, t, language)` and `farmToTemplateRow(farm, columns)` to work over `TemplateColumnSpec[]`, keep `FarmTooLargeForExcelError` and today's value record for the template columns.
- [x] 1.3 Add `fields: readonly UploadField[] | null` as the last parameter of `buildPolygonValidationSheets` and `buildLayerSheets`; compute the columns once per call, and size the validation result, inconsistency columns and overlap merge from `columns.length`.
- [x] 1.4 Run `pnpm exec vitest run src/utils/resultsExport.test.ts src/utils/excelTemplates.test.ts` from `apps/web`: green. Run the mutants of R1, R2, F1–F5: each turns its test red.

## 2. GeoJSON exports by the fields in the report

Files: apps/web/src/utils/download.ts, apps/web/src/utils/geojson.ts, apps/web/src/utils/geojson.test.ts

- [x] 2.1 Write the tests first in `utils/geojson.test.ts`:
  - **F6 fix tripwire** — with `cert_rfa` enabled and in the report, every generator (`generateGeoJsonFeature`, the polygons-validation and the layer-analysis generators) writes `"cert_rfa": "RA-123"` for a farm that has it and `"cert_rfa": ""` for one that doesn't. Mutant: `--find 'farm.attributes[field.id] ?? ""' --replace 'undefined'` … if that leaves the key, use `--find 'plan.custom.map(' --replace 'plan.custom.slice(0, 0).map('`.
  - **R3 regression guard** — a custom field enabled with `inReport: false` is not a property, and `ProducerName`, `ProducerCountry`, `ProductionPlace` and `Area` are unchanged. Mutant (on `utils/report/farmFields.ts`): `--find 'field.kind === "custom" && field.enabled && field.inReport' --replace 'field.kind === "custom" && field.enabled'`.
  - **F7 fix tripwire** — with the association enabled but out of the report, no feature has `association`; with the region disabled, none has `region`. Mutant: `--find 'plan.association.inReport ?' --replace 'true ?'`.
  - **R4 regression guard** — with `defaultUploadFields`, every generator's features deep-equal those written with `null` fields (and without the argument). Mutant: `--find 'plan.region.inReport ?' --replace '!plan.region.inReport ?'`.
  - **R5 regression guard** — the stage 1 `status` and the layer result properties win over a custom field of the same name (a custom field `status` in the report). Mutant (in `generateGeoJsonFarmsDataWithPolygonsValidation`): move `...feature.properties,` after the `status` entry.
- [x] 2.2 `getRowCommonDataAsObject(farm, fields = null)` per design decision 2, reusing `reportFieldPlan` from `utils/report/farmFields.ts`; documents stay out.
- [x] 2.3 `generateGeoJsonFeature(farm, fields = null)`; `generateGeoJsonFarmsDataWithPolygonsValidation(farmsData, results, fields = null)`; `generateGeoJsonFarmsDataWithLayerAnalysis(..., t, language, fields = null)`. Leave `layerImages.ts`' calls without `fields` (design decision 2: image requests don't change).
- [x] 2.4 Run `pnpm exec vitest run src/utils/geojson.test.ts src/utils/layerImages.test.ts`: green. Run the mutants of F6, F7, R3–R5: each turns its test red.

## 3. Wiring the country's fields into every export

Files: apps/web/src/components/page/polygonsValidation/DownloadPageData.tsx, apps/web/src/components/page/polygonsValidation/DownloadPageData.test.tsx, apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx, apps/web/src/components/page/territorialAnalysis/DownloadPageData.test.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/reportFields.test.tsx

- [x] 3.1 Write the tests first (mock `@/api/*` only where a test already does; feed `uploadFields` through `makeDataContext`):
  - **F8 fix tripwire** — stage 2 `DownloadPageData` (existing test file): with `uploadFields` holding `cert_rfa` in the report and a farm with it, the Excel download's sheet has the "Certificación RFA" column with the value, and the GeoJSON download's feature has `cert_rfa`. Mutant: in `territorialAnalysis/DownloadPageData.tsx`, `--find 'i18n.language,\n        fields' --replace 'i18n.language,\n        null'` (adapt to the final text of the `buildLayerSheets` call).
  - **F9 fix tripwire** — stage 1 `DownloadPageData` (new `polygonsValidation/DownloadPageData.test.tsx`, modelled on the stage 2 one): the same two assertions for `buildPolygonValidationSheets` and the polygons-validation GeoJSON. Mutant: pass `null` instead of `fields` in the GeoJSON call.
  - **F10 fix tripwire** — `DownloadFormatModal` (existing test file): the report GeoJSON carries `cert_rfa`. Mutant: pass `null` instead of `fields`.
  - **F11 fix tripwire** — `utils/reportFields.test.tsx`: the per-farm GeoJSON link of `FarmSheetPage` with `uploadFields` holding `cert_rfa` in the report decodes to a feature with `cert_rfa`; with `defaultUploadFields` it decodes to the same feature as without fields. Mutant: in `sections.tsx`, drop the `uploadFields` argument of the link's `generateGeoJsonFarmsDataWithLayerAnalysis` call.
- [x] 3.2 Read `useUploadFields().fields` in the three components, pass it to both exports and add it to each `useCallback` dependency list. Pass `uploadFields ?? null` in `FarmSheetPage`'s link.
- [x] 3.3 Run, from `apps/web`: the four test files above, `pnpm exec vitest run src/utils/reportAcceptance.test.tsx` (must stay green with no fixture regenerated), `pnpm exec tsc --noEmit` and `pnpm run lint`. Run the mutants of F8–F11.

## 4. Spec

Files: openspec/changes/export-results-by-upload-fields/specs/results-export/spec.md

- [x] 4.1 Check the delta spec still matches the implementation (requirement names equal to `openspec/specs/results-export/spec.md`), then `openspec validate export-results-by-upload-fields --strict`.
