Last change of the batch: builds on `generate-upload-templates` (`CORE_MANDATORY_COLUMNS`, `mandatoryCoreColumns`, `TemplateVariant` and the `columns:` i18n keys in `apps/web/src/utils/uploadTemplate.ts`) and reads the default templates with `readTemplateFixture` (`retire-static-templates`). Groups 1 and 2 write disjoint files; group 3 only runs commands. Run `pnpm exec vitest run <path>` from `apps/web` for each test file.

## 1. The reader

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/excel.test.ts, apps/web/src/utils/excelTemplates.test.ts, apps/web/src/utils/uploadFieldsReader.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Add to both locales `common:parseFileError:missingColumn` ("Falta la columna obligatoria «{{column}}». Descarga la plantilla actualizada desde el paso de carga y copia tus datos en ella." / en equivalent), `invalidFieldValue` (field, value, row) and `fieldTooLong` (field, max, row). Spanish in tú.
- [x] 1.2 `headerMatcher(fields)` and the normalization (design decision 2); `getHeaderKey` keeps its signature and behavior for the fixed names.
- [x] 1.3 `mandatoryColumns(fields, variant)` (design decision 3), built on `CORE_MANDATORY_COLUMNS`.
- [x] 1.4 `parseExcelData` reads the header row over the sheet's `!ref` (design decision 5).
- [x] 1.5 `loadExcelFileFarmsData(file, t, language, selectedCountry, { fields, variant, ignoredColumns })`: drop disabled builtin and custom columns; map custom columns to `attributes` with the conversions and checks of design decision 4; compute `fileErrors` for missing required columns and skip those columns in the row check; return `fileErrors` and include them first in `errorMessages`.
- [x] 1.6 Test (regression guard, `excelTemplates.test.ts`): the existing cases pass with `fields` = the default fixture and with `fields: null`, and a filled default template yields rows without `attributes`. Mutant: always set `attributes: {}`.
- [x] 1.7 Test (`uploadFieldsReader.test.ts`, a sheet built with `XLSX.utils.aoa_to_sheet`): with CO's fields requiring custom `rfa`, a row with it empty gives `mandatoryDataMissing` naming "Certificación RFA" and row 5; filled rows give `attributes: { rfa: "RFA-123" }`. Fix tripwire, red before 1.5. Mutant: skip custom fields in the required check.
- [x] 1.8 Test: `association` labelled "Cooperativa" is recognized from "COOPERATIVA " and from "Asociación"; a custom field is recognized by its `key` and by its English label in a Spanish page. Mutant: drop the whitespace collapsing / the `key` entry.
- [x] 1.9 Test: 19 default columns + 10 custom columns; the value in column AC reaches `attributes`. Fix tripwire (red on `A1:AA3`). Mutant: restore `range: "A1:AA3"`.
- [x] 1.10 Test: a missing required column gives exactly one file error naming it (es and en) and no row repeats it; a missing core column ("Productor" instead of "Nombre productor") gives one file error too. Mutant: drop the skip of missing columns in the row check.
- [x] 1.11 Test: `region` disabled drops the region of every row; an unknown custom-looking header is ignored.
- [x] 1.12 Test: custom values: a date cell → `"2024-03-15"`, "31/02/2024" → `invalidFieldValue`; number cell kept, "1.234,5" valid in es and invalid in en, "1,234.5" the reverse; `javascript:alert(1)` → `invalidFieldValue`; a number cell in a text field → its text; 501 trimmed characters in a text → `fieldTooLong`. Mutant: swap the es/en number patterns.
- [x] 1.13 Test: `mandatoryColumns(defaultFields, "coordinates")` equals `EXCEL_MANDATORY_HEADERS` and `"geo"` equals `GEO_FILE_EXCEL_MANDATORY_HEADERS` (as sets). Mutant: add `region` to the core list.
- [x] 1.14 Update `excel.test.ts` only where a signature changed; `validateRows`/`validateData` keep their behavior for the manual form.

## 2. Sources and the country change

Files: apps/web/src/utils/uploadSources.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/components/page/uploadData/useUploadSources.ts, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/utils/uploadExamples.test.ts, apps/web/src/utils/resultsExport.test.ts

- [x] 2.1 `ReadContext` gains `fields`; `ExcelSource` and `GeoSource` gain `readWith`; `readExcelSource` uses the `coordinates` variant and puts `fileErrors` in `errorMessages` unless the file has no coordinates (design decision 3); `attachExcel` uses the `geo` variant; `rereadSources` and `withAttributeRows` set `readWith`.
- [x] 2.2 `isReadForCountry(source, country, fields, fieldsLoading)` per design decision 6.
- [x] 2.3 `useUploadSources` reads `useUploadFields()`, passes `fields` in the context, waits while they load, re-reads stale sources when they arrive, and reports `reading` true while they load and the list isn't empty.
- [x] 2.4 Test (`uploadSources.test.ts`): `readExcelSource` with CO's fields and an Excel missing the `rfa` column → the source's `errorMessages` names the column and it isn't uploadable; an option 3 Excel on method 1 keeps only the without-coordinates message. Mutant: always merge `fileErrors`.
- [x] 2.5 Test (`useUploadSources.test.tsx`, fix tripwire, `getUploadFields` mocked): an Excel listed for EC (default fields) without the `rfa` column; switching to CO keeps `reading` true until CO's fields resolve, then the source has the missing-column error; the deleted rows stay deleted. Mutant: drop `readWith` from the staleness check.
- [x] 2.6 Adjust `uploadExamples.test.ts` and `resultsExport.test.ts` to the new `loadExcelFileFarmsData` options (default fixture as `fields`), without changing what they assert.

## 3. Checks

Files: (none: commands only)

- [x] 3.1 From `apps/web`: `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
