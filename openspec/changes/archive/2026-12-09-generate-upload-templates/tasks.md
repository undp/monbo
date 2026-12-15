First change of the batch (then `download-country-template`, `retire-static-templates`, `read-excel-by-country-fields`). The static templates are still in `apps/web/public/files/` during this change; the tests read them with `readPublicFile` as `excelTemplates.test.ts` does, and `retire-static-templates` repoints them. Run `pnpm exec vitest run <path>` from `apps/web` for each test file.

## 1. i18n

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Add `common:uploadTemplate`: `sheet`, `mandatory` ("OBLIGATORIO"/"MANDATORY"), `columns:<column>` and `examples:<column>` for each of the 19 `TEMPLATE_COLUMNS` with the static files' exact row-2 and row-3 text (newlines included), `examples:idGeo` (option 3's ID example), and `hints:text|number|date|link` ("Texto"/"Text", "Número"/"Number", "dd/mm/aaaa"/"dd/mm/yyyy", "https://…").

## 2. The generator

Files: apps/web/src/utils/uploadTemplate.ts, apps/web/src/utils/uploadTemplate.test.ts

- [x] 2.1 Export `type TemplateVariant = "coordinates" | "geo"`, `CORE_MANDATORY_COLUMNS` and `mandatoryCoreColumns(variant)` (design decision 1).
- [x] 2.2 Export `templateColumns(fields, variant, t, language)` returning `{ key, header, example, mandatory, textFormat }[]` (design decisions 1 and 2). `key` is the `TemplateColumn` for core and builtin columns and the custom field's `key`.
- [x] 2.3 Export `buildUploadTemplate(columns, t): Promise<Blob>` (design decision 3, `TEMPLATE_LAST_ROW = 940`) and `uploadTemplateFileName(country, language, variant)`.
- [x] 2.4 Test (regression guard): for each language and variant, the blob built from `src/test/fixtures/defaultUploadFields.json`, read back with `xlsx`, has rows 1-3 equal to the static file's over the template's columns. Mutant: `--find 'idGeo' --replace 'id'` in `uploadTemplate.ts`.
- [x] 2.5 Test: every `columns:<column>` value, in both languages, maps back to its own column through `getHeaderKey`. Mutant: change `columns.geometryType` in `en/common.json` to "Geometry".
- [x] 2.6 Test: with a custom required `rfa` (text, no example) after `association`, its column follows "Asociación", row 1 is "OBLIGATORIO" and row 3 "Texto"; with `example.es` set, row 3 is it. Mutant: ignore `field.required` for custom fields.
- [x] 2.7 Test: `region` disabled leaves no "Región" column in either variant; `association` labelled "Cooperativa" gives that header; `documents` required marks only "Enlace documento 1"; the `geo` variant has no coordinate column and marks ID.
- [x] 2.8 Test (fix tripwire for custom dates): every date column (production date, end date, a custom `date` field) has number format `@` on rows 3, 4 and 940 (read with `cellNF`/`sheetStubs`, as `excelTemplates.test.ts:117-133` does), a non-date column doesn't, and the end-date column's style equals the production date's (as `:134-164`). Mutant: drop the custom `date` case from `textFormat`. Observe it red before adding that case.
- [x] 2.9 Test: `uploadTemplateFileName("CO", "es", "geo")` is `m1-upload-file-template-geo-co-es.xlsx`.

## 3. The results export

Files: apps/web/src/utils/resultsExport.ts, apps/web/src/utils/resultsExport.test.ts

- [x] 3.1 Replace `loadTemplateHeaderRows` with `exportTemplateRows(t, language)` (design decision 4); `buildPolygonValidationSheets` and `buildLayerSheets` keep their signatures.
- [x] 3.2 Test (regression guard): the existing header assertions keep passing; add one that `exportTemplateRows` equals the static file's rows 1-3 cut to `TEMPLATE_COLUMNS`, in both languages, and that no `fetch` happens. Mutant: drop the mandatory mark of `cropType`.
