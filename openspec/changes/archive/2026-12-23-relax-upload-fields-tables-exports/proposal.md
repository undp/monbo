## Why

After `relax-upload-fields-api`, a farm's crop type, production and production period can be null, and `documents` is a core field. The app's tables and the exports still assume those values are always there:

- the validation table interpolates `farm.production` and its unit raw (`apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx:202-203`, so a null prints "null");
- its phone card looks every column up with a non-null assertion (`:505-520`);
- the GeoJSON and Excel exports dereference `farm.productionPeriod` (`apps/web/src/utils/download.ts:37-44`, `apps/web/src/utils/resultsExport.ts:96-111`);
- the farm details skip core fields, which would now hide the documents (`apps/web/src/utils/farmFieldRows.ts:48`), and print `farm.cropType` unconditionally (`apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx:72-76`).

## What Changes

- The upload list and the validation results show the Cultivo and Producción columns only when at least one farm has a value, with "—" for the others. The validation's phone card leaves out a missing crop or production.
- The farm details show the crop type row only when the farm has one, never give the production fields a row, and always show the documents.
- The Excel exports write empty cells for null values. Their fallback mandatory marks (fields not loaded) stay today's.
- The GeoJSON export writes the production properties only when their field is in the report and the farm has the value, and never writes `0`, `"null"` or `""` for a missing one.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `results-export`: production values in both exports when null, and the GeoJSON's production properties following the report flags.
- `validation-results`: conditional Cultivo / Producción columns and the card's line.
- `farm-upload`: the upload list's conditional Cultivo / Producción columns.
- `territorial-analysis`: the farm's detail (crop row, production fields, documents as core).

## Impact

- Web: `utils/download.ts`, `utils/resultsExport.ts`, `utils/farmFieldRows.ts`, `components/page/uploadData/FarmRowsTable.tsx`, `components/page/polygonsValidation/ValidationResultsTable.tsx`, `components/page/territorialAnalysis/FarmDetails.tsx`, and their tests.
- With the default configuration, every table, export and detail is unchanged.

## Non-goals

- The PDF report (`relax-upload-fields-report`).
- A visible-in-tables flag per field (the `upload-fields` spec forbids one).
