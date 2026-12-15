## Why

Card 2's examples, a GeoJSON and a zipped Shapefile, are static files made with the default configuration (`apps/web/src/config/uploadExamples.ts:18-19`). In a country with a required custom field, or with `association` or `documents` required, neither uploads without editing it. D17 (undp/monbo#236), option a: no one downloads an example that doesn't upload.

## What Changes

- Card 2's GeoJSON example is generated in the browser from the selected country's fields: the same farms and attribute names as today, plus each enabled custom field under its `key`, and a value on every farm for every required field. Named `ejemplo-fincas-con-datos-<cc>.geojson` / `example-farms-with-data-<cc>.geojson`.
- The Shapefile example stays static, and card 2 offers it only when it uploads under the country's fields: when every required attribute is one the static Shapefile fills on every feature. Otherwise, and while the fields load or after they failed, it is not offered; with the fields loaded, a short note says to use the GeoJSON example.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: a new requirement, "Card 2's examples follow the country's fields".

## Non-goals

- Generating a Shapefile in the browser (a `.shp`/`.shx`/`.dbf` writer): the static one covers the countries whose required fields it fills, and the GeoJSON covers every country.
- Moving the static GeoJSON out of `public/`: `retire-static-upload-examples`.

## Impact

- Web: `utils/uploadExampleFarms.ts` and `utils/countryFiles.ts` (from `generate-excel-upload-examples`), `config/uploadExamples.ts`, `FarmsUploadStep`, locales and tests.
- No API, contract or generated file change.
