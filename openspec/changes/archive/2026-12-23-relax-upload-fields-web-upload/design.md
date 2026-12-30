## Context

Every upload source produces `FarmRow`s that `POST /farms/parse` validates (`apps/web/src/interfaces/FarmRow.ts`). The sources check required data before sending. They share the field-to-column map `FIELD_COLUMNS` (`apps/web/src/utils/uploadFields.ts:9-31`) and drop a disabled builtin's columns (`disabledColumns`, `apps/web/src/utils/excel.ts:886-891`). That drop already covers the four production fields once they are builtin. What doesn't follow the flags:

- **Template:** `templateColumns` marks a single-column core field from `coreMandatory` and a multi-column one (production) from `coreMandatory.has(column)`. It marks documents from `field.required` (`uploadTemplate.ts:93-117`).
- **Excel reader:** `mandatoryColumns` starts from `mandatoryCoreColumns(variant)` and pushes a required builtin's `field.id`, which is not a column for `production` (`excel.ts:652-662`). The reader splits the required columns into `mandatoryHeaders` (core, checked by `validateRows`) and `fieldColumns` (builtin/custom, checked by `builtinErrors`) using `mandatoryCoreColumns` (`excel.ts:1036-1042`, `:1206-1214`). The row-3 warning keys on the production-date column (`excel.ts:1233-1238`).
- **Geo reader:** `geoAttributeColumns` reads `CORE_COLUMNS` with their fixed `mandatory` (`geoAttributes.ts:142-150`, `:215-217`) and only `region`/`association`/`documents` from the fields (`:219-237`). `geoFeaturesToFarmRows` computes the missing data from `column.required` (`geoFile.ts:337-345`).
- **Manual form:** `formLayout` places `productionDate`/`production`/`cropType` as `core` items (`ManualFarmModalForm.ts:150-160`). `validateManualFarm` requires `MANDATORY_FIELDS` (`:324-326`) and the quantity (`:337-347`), and validates the row with `EXCEL_MANDATORY_HEADERS` (`:419-424`). Documents are read as a builtin (`:322`, `:350-366`).
- **Examples:** `geojsonFeature` writes the production properties unconditionally (`countryFiles.ts:181-188`).

## Goals / Non-Goals

**Goals:** every source follows the four fields' flags; `null` fields keep today's behaviour; the default configuration reads exactly as today.

**Non-Goals:** anything after the upload; renaming columns.

## Decisions

### D1. Two sets of mandatory columns: the core ones and the default configuration's

`CORE_MANDATORY_COLUMNS` becomes `["producerName"]`, and `mandatoryCoreColumns(variant)` adds the coordinates or the ID. `EXCEL_MANDATORY_HEADERS` / `GEO_FILE_EXCEL_MANDATORY_HEADERS` (`excel.ts:628-645`) keep their values and now mean "the default configuration's mandatory columns". The parity tests that pin them stay unchanged (`uploadFields.test.ts:18-22`, `uploadFieldsReader.test.ts:409-421`, `uploadExamples.test.ts:445-452`).

`mandatoryColumns(null, variant)` returns those default sets. With fields, it returns `mandatoryCoreColumns(variant)` plus `FIELD_COLUMNS[field.id]` of each enabled required builtin, plus `attr:<key>` of each custom one. In the reader, `mandatoryHeaders` (checked by `validateRows`, named by `headerKeywordsMappings`) becomes "the required columns that aren't `attr:`, `region` or `association`". So production keeps the fixed header names in its messages, as today.

- *Rejected:* keeping production in the core constant and subtracting disabled ones. It leaves two sources of truth for one flag.

### D2. Pairing rules live in one pure helper

`utils/uploadFields.ts` gains `pairedMissingColumns(row): TemplateColumn[]`:

- `["productionQuantityUnit"]` when the quantity is present and the unit blank;
- `["productionDate"]` when the end date is present and the start date blank.

The Excel reader adds them to the row's missing data (`mandatoryDataMissing`), the geo reader to the feature's missing columns (`mandatoryAttributeMissing`), and the manual form marks the field `required`. A disabled field's values are already dropped before the helper runs, so it never fires for one. It lives in `uploadFields.ts`, which pulls no `xlsx`/`exceljs` (the reason `templateHeaders.ts` exists).

- *Rejected:* leaving it to the API's `field_required`. The user would only learn of it at validation, row by row.

### D3. Geo reader: the production columns become field-driven

In `geoAttributeColumns`, `productionDate`, `productionDateEnd`, `productionQuantity`, `productionQuantityUnit` and `cropType` leave `CORE_COLUMNS` and are built like `region`/`association`: `required` comes from `field ? field.enabled && field.required : geoAttributeMappings[key].mandatory`, and a disabled field's columns go to `hidden`. `geoAttributeMappings[...].mandatory` (`geoAttributes.ts:61-121`) stays the `null`-fields default. Documents are always read and never required.

### D4. Row-3 warning without a date column

When the file has no production-date header, row 3 is a farm when its ID cell is filled and, normalized like a header (`normalizeHeader`, `templateHeaders.ts:39-40`, with line breaks as spaces), differs from every value of `common:uploadTemplate:examples:id` and `:idGeo` in `es` and `en`. The template's ID example is always present, since `id` is core.

- *Rejected:* checking the coordinates cell. Method 3's template has none.

### D5. Manual form

`DEFAULT_FORM_FIELDS` (`ManualFarmModalForm.ts:97-109`) becomes the default configuration with the new kinds. `formLayout` places `productionDate` (and the end date under it, when the end date is enabled), `production` (quantity and unit) and `cropType` as `core` form items with `required` from the field, and skips them when disabled. `documents` (core) always yields the documents item, not required. `validateManualFarm`:

- requires what `formLayout` marks required;
- checks the quantity's number rules only when one is typed;
- applies D2;
- sends `null` for a disabled or empty optional value;
- validates the row with the required columns of D1 (`mandatoryColumns` minus `attr:`, `region`, `association`, coordinates) instead of `EXCEL_MANDATORY_HEADERS`.

`ManualFarmFields.tsx` renders items by kind and needs no change.

### Data shape, API contract, cross-stack wiring

N/A: the change consumes `UploadField` and `FarmRow` as they are after `relax-upload-fields-api`; it adds no route or type.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `utils/uploadTemplate.ts` | Long headers were once cut off. Renaming a header needs a reader keyword with no alias. The default template must keep its rows 1–3 byte for byte. | PR #294 (f9315112); PR #228; `uploadTemplate.test.ts:74-86` |
| `utils/excel.ts` | Importing it drags `xlsx`/`exceljs` into the PDF worker. Only the first sheet is read. Date cells left in "General" format flip month and day on en-US machines. The row-3 warning was a fixed bug: without the date column it would silently stop firing. | PRs #255/#256 (b7c51a86, 83dabeeb); PR #287; PR #211; PR #275; `excel.ts:1233-1238` |
| `utils/uploadFields.ts` | It must stay free of heavy imports, because the template, the readers and the report use it. | `uploadFields.ts:1-6` |
| `utils/geoAttributes.ts` | A language default of `"es"` once hid English labels. A fixed name always wins over a custom key, so names are claimed in order. | PR #258 (e00c1fd1); `geoAttributes.ts:188-199` |
| `utils/geoFile.ts` | In a mixed column a 3-decimal number came back as text. `production` exported as `"12.345"` came back ambiguous. `CORE_NUMBER_COLUMNS` checks the quantity whatever the config, which is harmless once a disabled column is not read. | PR #277; PR #264 (dee86716); `fieldValues.ts:82` |
| `utils/countryFiles.ts` | The Shapefile example must be hidden when it lacks a required field, and the spec once contradicted itself. Example farms are shifted into each country. | PR #263 A5; PR #274 |
| `manualFarm/ManualFarmModalForm.ts` | Reference rows were once parsed with the form's number rule (`"1,500"` read as 1.5 ha). The form once accepted infinity. | PR #304 (3fce9e11); PR #305 |
| Tests (`uploadTemplate.test.ts`, `uploadFieldsReader.test.ts`, `excel.test.ts`, `geoAttributes.test.ts`, `geoFile.test.ts`, `countryFiles.test.ts`, `ManualFarmModalForm.test.ts`, `uploadFields.test.ts`) | The parity tests pin the default sets. They must stay green unchanged, which is the proof that the default and `null` behaviour didn't move. | `uploadFields.test.ts:18-22`; `uploadFieldsReader.test.ts:409-421` |

## Risks / Trade-offs

- [The ID heuristic flags a row-3 farm whose ID equals the example text.] → Practically impossible, and the warning doesn't block.
- [A country's file with extra production columns is read silently.] → That is the user's decision ("extra columns are silently ignored").

## Signal tracing

N/A: no signal between pipeline stages.
