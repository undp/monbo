## Context

- Examples today: `getUploadExamples(locale)` gives static paths (`apps/web/src/config/uploadExamples.ts:33-42`); card 1 links `examples.excel`, card 3 `examples.kml` and `examples.geoExcel` as `<a href download>` (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:190-205`, rendered by `HowToSteps.tsx:91-100`).
- Templates: `templateColumns(fields, variant, t, language)` (`apps/web/src/utils/uploadTemplate.ts:58-118`) and `buildUploadTemplate(columns, t, language)` (`:141-199`, rows 1 to 3, borders to `TEMPLATE_LAST_ROW` 940, `@` format on date columns from row 3). `useUploadTemplateDownload(variant)` (`apps/web/src/hooks/useUploadTemplateDownload.ts:20-47`) gives `loading | unavailable | ready` and saves the blob; `TemplateDownloadButton` (`apps/web/src/components/reusable/TemplateDownloadButton.tsx:21-66`) renders it and its own unavailable message. The landing uses it too (`apps/web/src/components/page/landing/StepCard.tsx:166-173`).
- The static examples' data is in `apps/web/scripts/generate-upload-examples.py`: producers `:115-121`, IDs and places `:157-160`, the cells `:267-295` (documents only on the `…001` farm, association empty on farms 3 and 5, area only on the point, coordinates GeoJSON for farms 1, 2 and 5 and WKT for 3 and 4).
- Reading: `readExcelSource` and `readGeoFileWithExcel` (`apps/web/src/utils/uploadSources.ts`), used by `apps/web/src/utils/uploadExamples.test.ts:196-283`. The Excel reader skips rows 1 to 3 and numbers rows from 4 (`apps/web/src/utils/excel.ts:637`). Dates are read by `readProductionDay`, which takes `yyyy-mm-dd` and `dd/mm/yyyy` text (`apps/web/src/utils/productionDate.ts:21-53`).

## Goals / Non-Goals

**Goals:** cards 1 and 3's Excel examples are the country's template filled in and upload without errors under any configuration; with the default one they read as today's; one download mechanism for templates and examples.

**Non-Goals:** see the proposal.

## Decisions

### D1. The example farms are data in the web

`utils/uploadExampleFarms.ts` holds the farms the static files carry, copied from them (not recomputed): for each farm its `id`, `producerName`, `productionDate` (`yyyy-mm-dd`), `productionQuantity`, `region`, `association` (or `null`), `area` (or `null`), `geometryType`, and for method 1 its coordinates exactly as the static file's cells (`coordinatesFormat` and `farmCoordinates` text). `OPTION_1_FARMS` (`E1-001`…`E1-005`) and `OPTION_3_FARMS` (`E3-001`…`E3-005`). The unit is `kg`. The crop, the document name and the fixed custom text are i18n keys (`common:uploadExamples:crop`, `:documentName`, `:customText`), since they are text in the user's language; names, regions and the association are proper nouns and stay as constants.

Alternative rejected: porting the Python generator's shapes and `orient()`. It must match the static files to the digit, and copying the text does by construction.

### D2. Rows from the template's columns

`utils/countryFiles.ts` exports `exampleRows(columns, farms, t, language, fields)` → one array of cells per farm, aligned with `templateColumns(fields, variant, t, language)`, by column `key`:
- `id`, `producerName`, `productionQuantity` (a number), `productionQuantityUnit`, `region`, `cropType`, `association`, `area`, `geometryType`, `coordinatesFormat`, `farmCoordinates`: from the farm;
- `productionDate`: the farm's day as `dd/mm/yyyy` text (the column is text-formatted, as the template's hint asks); `productionDateEnd`: empty;
- `documentName1` / `documentUrl1`: `common:uploadExamples:documentName` and `https://www.example.org/<id>.pdf` on the `…001` farm; other document columns empty;
- a required builtin field the farm leaves empty gets a value on every farm: `association` the example association; `documents` the document on every farm;
- a custom field, on every farm, enabled or not required: `text` its `example[language]` trimmed when it has 1 to 500 characters, else `common:uploadExamples:customText`; `number` the number `100`; `date` the farm's day as `dd/mm/yyyy`; `link` `https://www.example.org/<id>`.

`buildUploadTemplate(columns, t, language, rows = [])` writes `rows` from row 4, inside the same borders. `buildCountryFile(file, { fields, country, t, language })` returns `{ blob, name }` for `file: CountryFile`, `type CountryFile = "template" | "templateGeo" | "example" | "exampleGeo"` (method 3's template and Excel example are the `Geo` ones). Names: the template's as today (`uploadTemplateFileName`), the examples' from `config/uploadExamples.ts` with `-<cc>` before `.xlsx`, country in lower case.

### D3. One download for every generated file

`useUploadTemplateDownload(variant)` becomes `useCountryFileDownload(file: CountryFile)` (`hooks/useCountryFileDownload.ts`), with the same states and `buildCountryFile`. `TemplateDownloadButton` becomes `CountryFileDownloadButton` with a `file` prop and a `hideUnavailable` prop. The landing passes `file="template"` and keeps its message. In the upload step, `HowToLink` gets `file?: CountryFile` in place of `template?`, `HowToSteps` renders every generated link with `hideUnavailable` and shows **one** message under the links when the fields failed: `common:farmsUpload:filesUnavailable` ("No pudimos cargar los campos de {{country}}. Recarga la página para descargar estos archivos."). Card 1: template + example; card 3: template, KML (static `href`), Excel example.

Alternative rejected: keeping a separate hook per file type. The states and the failure message would drift.

### D4. File count

The change touches about 18 files, over the 15 of one coder run: four are mechanical renames (hook, button and their tests) and two are locale files. Splitting the rename into its own change would leave one change whose only purpose is a name. It stays one change.

## API contract / Data shape / Cross-stack wiring

N/A: no route or contract change; the examples are built from `GET /fields`, which the web already loads.

## Signal tracing

N/A: no new signal. The `loading | unavailable | ready` status is the existing one, now shared by the examples.

## Hazards (Step 2b)

- `apps/web/src/utils/uploadTemplate.ts`: rows 1 to 3 of the default template must stay equal to the fixtures (`uploadTemplate.test.ts`, spec "The upload template is generated from the country's fields"); `rows` must default to none so the template is unchanged.
- `apps/web/src/hooks/useUploadTemplateDownload.ts` / `TemplateDownloadButton.tsx`: D16 requires the downloads disabled while loading and on failure; #256 tests pin it (`TemplateDownloadButton.test.tsx:22-41`). The rename must keep those tests.
- `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`: the step is shared by both stages' upload pages (`variant` page/embedded, `:93-98`); `FarmsUploadStep.test.tsx:142-166` pins that no link points to a static template.
- `apps/web/src/components/page/landing/StepCard.tsx`: the landing's template download (D16: also generated); only the prop changes.
- `apps/web/src/utils/uploadExamples.test.ts`: it reads the static files through `readPublicFile`; the Excel cases switch to the generated files and keep the static ones as the reference.
- Locales: parity test.
- Text sizes: any new `fontSize` must be one of `config/typeScale.ts`'s (`typeScale.test.ts`).

## Risks / Trade-offs

- The example data now lives in the web and in the Python script. The parity test (task 4) fails if they drift; `retire-static-upload-examples` makes the static files test fixtures.
- A custom `text` field's admin example can be anything up to 500 characters; a longer one falls back to the fixed text.

## Migration Plan

None. Files downloaded before keep uploading as today.
