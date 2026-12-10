## Context

- Card 2's links are static (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:195-198`). The static GeoJSON (`apps/web/public/files/examples/es/ejemplo-fincas-con-datos.geojson`) is written by `write_geojson` (`apps/web/scripts/generate-upload-examples.py:328-360`): properties `id`, `ProducerName`, `productionDate`, `productionQuantity`, `productionQuantityUnit`, `cropType`, `Area`, `region`, `association`. The Shapefile by `shapefile_frame` (`:363-382`): `ID`, `PRODUCTOR`, `FECHA_PROD`, `CANTIDAD`, `UNIDAD`, `CULTIVO`, `AREA_HA`, `REGION`, `ASOCIACION`; association empty for two producers (`:115-121`), area only on the point, no documents.
- A geo file is read by `geoAttributeColumns(fields)` (`apps/web/src/utils/geoAttributes.ts:187-248`): a custom field by its `key` (Shapefile: the key in upper case), each column with `required`.
- After `generate-excel-upload-examples`: `uploadExampleFarms.ts`, `countryFiles.ts` (`CountryFile`, `buildCountryFile`, `exampleRows`), `useCountryFileDownload`, `CountryFileDownloadButton` and `HowToLink.file`.
- `apps/web/src/utils/uploadExamples.test.ts:112-162` reads the static Shapefile's `.dbf` records (`readDbf`).

## Goals / Non-Goals

**Goals:** card 2 never offers a file that doesn't upload under the selected country's fields; the GeoJSON shows the country's fields.

**Non-Goals:** see the proposal.

## Decisions

### D1. The GeoJSON example

`GEOJSON_FARMS` (`E2-001`…`E2-005`) in `uploadExampleFarms.ts`, with each geometry copied from the static GeoJSON. `buildCountryFile("exampleGeojson", …)` builds a `FeatureCollection`, properties in today's order: `id`, `ProducerName`, `productionDate` (`yyyy-mm-dd`), `productionQuantity` (number), `productionQuantityUnit`, `cropType` (`common:uploadExamples:crop`), `Area` (the point's 2.5, else `null`), `region` and `association` unless disabled (association `null` where the data has none, unless required), `documentName1`/`documentUrl1` only when `documents` is required (every farm), then each enabled custom field under its `key`, with the value rules of `exampleRows` (design D2 of `generate-excel-upload-examples`) except `date` as `yyyy-mm-dd` and `number` as a JSON number. Serialized as `JSON.stringify(collection, null, 2) + "\n"`, type `application/geo+json`.

### D2. The Shapefile is offered only when it uploads

```ts
// The attributes the static Shapefile example fills on every feature.
export const SHAPEFILE_EXAMPLE_ATTRIBUTES: ReadonlySet<string> = new Set([
  "producerName", "productionDate", "productionQuantity",
  "productionQuantityUnit", "cropType", "region",
]);
export const shapefileExampleUploads = (fields: readonly UploadField[]): boolean =>
  geoAttributeColumns(fields)
    .filter((column) => column.required)
    .every((column) => SHAPEFILE_EXAMPLE_ATTRIBUTES.has(column.column));
```

In `countryFiles.ts`. `FarmsUploadStep` offers the Shapefile link when `fields !== null && shapefileExampleUploads(fields)`; when `fields !== null` and it's false, card 2 shows `common:farmsUpload:cards:geoData:shapefileExampleHidden` ("El ejemplo Shapefile no trae los campos obligatorios de {{country}}. Usa el ejemplo GeoJSON."). A test pins the set against the static file (task 2.2), so the set can't claim an attribute the file lacks.

Alternatives:
- (b) Generate the Shapefile in the browser: a `.shp`, `.shx` and `.dbf` writer (about 200 lines of binary format) zipped with `jszip`, whose output only GDAL (the API test) can confirm, and only from a committed fixture. Its cost is a change of its own, for the few countries whose required fields the static file lacks.
- (c) Drop the Shapefile example. Loses the short names' example for every country, also those it serves.

## API contract / Data shape / Cross-stack wiring

N/A: no route or contract change.

## Signal tracing

N/A: no new signal.

## Hazards (Step 2b)

- `apps/web/src/utils/countryFiles.ts`, `uploadExampleFarms.ts`: created by the previous change; the Excel tests must stay green.
- `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`: card 2 also opens the fields help (`onFieldsHelp`, `:331`); it must stay.
- `apps/web/src/utils/uploadExamples.test.ts`: the static Shapefile case stays; the GeoJSON case switches to the generated file and keeps the static one as the reference. The API's `test_upload_examples.py` keeps sending the static GeoJSON through GDAL, so the generated default must keep its names and shapes (parity test).
- `apps/web/src/utils/geoAttributes.ts`: read only; CAMPOS-10 (#260) may change a comment there in parallel.
- Locales: parity test.

## Risks / Trade-offs

- A country whose required fields the Shapefile lacks has no Shapefile example: the note points to the GeoJSON, and the fields help lists the Shapefile names.

## Migration Plan

None.
