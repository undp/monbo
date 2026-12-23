## Why

After `relax-upload-fields-api`, a country may make the production date, production (quantity and unit) and crop type optional or turn them off, and `documents` is always optional. The web's upload side still hard-codes them:

- the template marks them mandatory whatever the fields say (`CORE_MANDATORY_COLUMNS`, `apps/web/src/utils/uploadTemplate.ts:29-35`, used at `:93-117`);
- the Excel reader requires them (`mandatoryColumns`, `apps/web/src/utils/excel.ts:652-662`);
- the geo reader requires them (`CORE_COLUMNS` with fixed `mandatory`, `apps/web/src/utils/geoAttributes.ts:142-150`, `:215-217`);
- the manual form requires them (`MANDATORY_FIELDS`, `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:63-69`, `:324-326`);
- the GeoJSON example always writes them (`apps/web/src/utils/countryFiles.ts:181-188`).

So a country that drops them would still be asked for them, and its uploads would fail.

## What Changes

- The template marks the four production fields from their `required` flags, gives a disabled one no column, and never marks the documents.
- The Excel and geo readers require the four fields only when the country requires them, drop a disabled one's columns silently, and read a country's file with extra columns without errors. With the fields still `null`, they keep the default configuration's mandatory data.
- Every source applies two pairing rules even for optional fields: a quantity needs its unit, and an end date needs a start date. A unit alone is not an error.
- The row-3 "example row is a farm" warning also works without a production date column (by the ID cell).
- The manual form places the four fields by the country's flags, hides disabled ones, sends optional empty ones as null, and never requires documents.
- The GeoJSON example leaves out a disabled production field's properties.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: template marks, Excel reader requirements, geo file mandatory data, and the row-3 warning without a date column.
- `manual-farm-entry`: the form's sections and requirements follow the country's production fields; documents are never required.

## Impact

- Web: `utils/uploadTemplate.ts`, `utils/excel.ts`, `utils/uploadFields.ts`, `utils/geoAttributes.ts`, `utils/geoFile.ts`, `utils/countryFiles.ts`, `components/page/uploadData/manualFarm/ManualFarmModalForm.ts`, and their tests.
- With the default configuration and with `null` fields, every source reads exactly as today. The default template and example fixtures (`src/test/fixtures/upload-templates/`, `src/test/fixtures/upload-examples/`) don't change.

## Non-goals

- Results tables, report and exports (`relax-upload-fields-report`, `relax-upload-fields-tables-exports`).
- An EUDR marker in the template (a later demo variant).
- Changing the static KML and Shapefile examples.
