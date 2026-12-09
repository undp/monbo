## Notes for the coder

- Runs after `generate-excel-upload-examples`: it extends `CountryFile`, `buildCountryFile` and `uploadExampleFarms.ts`.
- Web only. Do not touch the static files, the Python script or the API test.
- Mutants run from `apps/web` with
  `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t> --expect red`.
  Keep `SHAPEFILE_EXAMPLE_ATTRIBUTES`, `shapefileExampleUploads` and `"exampleGeojson"` literal, or adapt the `--find` and say so.

## 1. The GeoJSON example

Files: apps/web/src/utils/uploadExampleFarms.ts, apps/web/src/utils/countryFiles.ts, apps/web/src/utils/countryFiles.test.ts, apps/web/src/config/uploadExamples.ts

- [x] 1.1 `GEOJSON_FARMS` and `buildCountryFile("exampleGeojson", …)` (D1); `ejemplo-fincas-con-datos-<cc>.geojson` / `example-farms-with-data-<cc>.geojson`.
- [x] 1.2 Tests in `countryFiles.test.ts` (**fix**: none exist): default fields → 5 features with today's property names and no custom one; disabled `region` → no `region` property; required `association` → every feature has one; required `documents` → every feature has `documentUrl1`; a custom `number` → a JSON number, a `date` → `yyyy-mm-dd`, a `link` → an `https` URL, under the field's `key`.
  - Mutant: `--file src/utils/countryFiles.ts --find "JSON.stringify(collection, null, 2)" --replace "JSON.stringify({ ...collection, features: [] }, null, 2)"` → red.
- [x] 1.3 `shapefileExampleUploads` and `SHAPEFILE_EXAMPLE_ATTRIBUTES` (D2). Tests: default fields → true; required `association`, required `documents`, a required custom field → false; an optional custom field → true; required `region` → true.
  - Mutant: `--find ".filter((column) => column.required)" --replace ""` → red.

## 2. Card 2 and the uploads

Files: apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json, apps/web/src/utils/uploadExamples.test.ts

- [x] 2.1 Card 2: the GeoJSON as `file: "exampleGeojson"`; the static Shapefile link only when `fields !== null && shapefileExampleUploads(fields)`; the note otherwise when `fields !== null`; the fields help stays. Locale key in both.
  - Tests in `FarmsUploadStep.test.tsx`: **fix** card 2's "Ejemplo GeoJSON" saves `ejemplo-fincas-con-datos-co.geojson`; **fix** with a required custom field, no "Ejemplo Shapefile" and the note shows; **regression guard** with the default fields, "Ejemplo Shapefile" links to the static zip; **fix** with the fields failed, no Shapefile link and the GeoJSON button disabled.
  - Mutant: `--file src/components/page/uploadData/FarmsUploadStep.tsx --find "shapefileExampleUploads(fields)" --replace "true"` → red.
- [x] 2.2 In `uploadExamples.test.ts`:
  - **regression guard** (parity): the generated GeoJSON with the default fields, mocked through `importGeoFile` as the static one is and read by `readGeoSource`, gives exactly the static GeoJSON's rows, in `es` and `en`;
  - **fix**: with required custom fields of the four types and `association` and `documents` required, the generated GeoJSON uploads without errors, each farm with the four values in `attributes`;
  - **regression guard**: every attribute of `SHAPEFILE_EXAMPLE_ATTRIBUTES` has a value in every record of the static Shapefile's `.dbf` files (with `readDbf`, under any of its accepted names), and `association` and `documentUrl1` don't.
  - Mutant: `--file src/utils/countryFiles.ts --find "\"cropType\", \"region\"," --replace "\"cropType\", \"region\", \"association\","` → red (adapt to the set's literal).

## 3. Verify

- [x] 3.1 From `apps/web`: `pnpm exec vitest run` on the touched tests plus `src/locales/locales.test.ts`; `pnpm exec tsc --noEmit`; `pnpm run lint`.
