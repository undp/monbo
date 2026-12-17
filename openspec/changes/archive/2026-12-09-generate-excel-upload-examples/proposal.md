## Why

The upload step's example files are static (`apps/web/src/config/uploadExamples.ts:15-30`, served from `apps/web/public/files/examples/{es,en}/`), made with the default configuration by `apps/web/scripts/generate-upload-examples.py`. In a country with a required custom field, methods 1 and 3's Excel examples don't upload without editing them. D16 (undp/monbo#236) already decided that no one downloads a wrong template; D17, option a, extends it to the examples.

## What Changes

- Method 1's example (the template filled in, with coordinates) and method 3's Excel example (data by ID) are generated in the browser from the selected country's fields, like the template: the same columns as that country's template, rows 1 to 3 as the template, and the example farms from row 4, with a valid value for every enabled field.
- The template and example downloads share one generated-file download: disabled while the country's fields load, and disabled with one message per method when `GET /fields` fails.
- The KML of method 3 stays static: it only carries geometries and IDs.
- The generated files are named after the country: `ejemplo-fincas-con-coordenadas-<cc>.xlsx` / `example-farms-with-coordinates-<cc>.xlsx` and `ejemplo-datos-produccion-por-id-<cc>.xlsx` / `example-production-data-by-id-<cc>.xlsx`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "Each card has example files" (cards 1 and 3's Excel examples are generated) and a new requirement, "The Excel examples are generated from the country's fields".

## Non-goals

- Method 2's GeoJSON and Shapefile: `generate-geojson-upload-example`.
- Moving the static Excel examples out of `public/` and the API test's paths: `retire-static-upload-examples`.
- The sample report of the start page (`ejemplo-reporte.pdf`): a sample of a report, not a file to upload.

## Impact

- Web: `utils/uploadTemplate.ts` (rows below the example row), a new `utils/uploadExampleFarms.ts` and `utils/countryFiles.ts`, the download hook and button (renamed from the template-only ones), `HowToSteps`, `FarmsUploadStep`, the landing's `StepCard`, `config/uploadExamples.ts`, locales and tests.
- No API, contract or generated file change.
