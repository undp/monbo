## Context

- `loadExcelFileFarmsData(file, t, language, selectedCountry, { mandatoryHeaders, ignoredColumns })` (`apps/web/src/utils/excel.ts:1004-1137`) reads the first sheet; `parseExcelData` takes the headers from row 2 of `A1:AA3` (`:927-944`) and the data with `sheet_to_json` keyed by row-2 header from row 4 on. Each header maps to an internal key with `getHeaderKey` (`:607-613`), which splits a two-language header by line and compares lowercased, trimmed names to `headerKeywordsMappings` (`:577-604`). Rows are trimmed, blank becomes null, dates go through `readProductionDay`, the document columns become `documents`, and `validateRows` (`:799-903`) reports one `mandatoryDataMissing` per row and missing column.
- Callers: `readExcelSource` (method 1, default mandatory headers) and `attachExcel` (method 3, `GEO_FILE_EXCEL_MANDATORY_HEADERS`, coordinates ignored) in `apps/web/src/utils/uploadSources.ts:104-128` and `:193-245`. `readExcelSource` only keeps `rowProblems`; its `errorMessages` is the without-coordinates message or empty (`:114-126`). The manual form calls `validateData` with `EXCEL_MANDATORY_HEADERS` (`ManualFarmModalForm.ts:225-227`), which stays as is (CAMPOS-5).
- A source records the country it was read for (`readFor`, `uploadSources.ts:44-47`, `:65`); `useUploadSources` re-reads every listed source whose `readFor` isn't the selected country (`useUploadSources.ts:143-187`), and `reading` stays true while one isn't (`:209-213`). `settled` re-reads a source the country changed under while it was read (`:75-83`).
- The fields: `useUploadFields()` (`apps/web/src/hooks/useUploadFields.ts:10-23`). On a country change `DataContext` drops the old country's fields at once (`apps/web/src/context/DataContext.tsx:405-418`), so the fields are `null` until the new ones arrive.
- `POST /farms/parse` rejects a text or link value that isn't a string, and reads numbers with `parse_float_string` (`apps/api/app/modules/farms/fields.py:98-126`, `apps/api/app/utils/numbers.py:4-28`).

## Goals / Non-Goals

**Goals:** the reader follows the selected country's fields, today's Excel files read the same with the default configuration, custom values reach `attributes` in the shape the API accepts, and the list is re-read with the new country's fields.

**Non-Goals:** see the proposal.

## Decisions

### 1. The read context carries the fields

`ReadContext` (`uploadSources.ts:92-96`) gains `fields: UploadField[] | null`, and `loadExcelFileFarmsData` takes `{ fields, variant }` instead of `mandatoryHeaders`: `variant` is `generate-upload-templates`' `TemplateVariant` (`"coordinates"` for method 1, `"geo"` for method 3, which also ignores the coordinate columns as today). `EXCEL_MANDATORY_HEADERS`, `GEO_FILE_EXCEL_MANDATORY_HEADERS`, `TEMPLATE_COLUMNS` and `getHeaderKey` stay exported for the manual form, the export and the parity test (`apps/web/src/utils/uploadFields.test.ts`).

With `fields === null` (the fields failed to load) the reader uses only the core rules and the fixed names: builtins are optional, custom columns are ignored. The API still validates each farm against the country's fields. The template download is disabled in that state (`download-country-template`), so this only covers a file the user already has.

Alternative rejected: keeping `mandatoryHeaders` as an option and computing it in the callers. Every caller would need the fields and the variant anyway, and the header matching needs the fields too.

### 2. Header matching

`headerMatcher(fields)` builds one map from a normalized name (lowercase, trimmed, inner whitespace collapsed) to a column:

1. today's es/en names in `headerKeywordsMappings`, for every core and builtin column and the old `country` column;
2. the current `label.es` and `label.en` of `region` and `association`;
3. for each custom field: its `key`, `label.es` and `label.en`, mapped to `attr:<key>`.

Earlier entries win, so a custom label can't take a core or builtin column. A header may still hold both languages, one per line. A column of a disabled builtin (`region`, `association`, `documents`) or of a disabled custom field is dropped from every row; a header nobody claims is ignored as today.

### 3. Required columns and missing columns

`mandatoryColumns(fields, variant)` returns `mandatoryCoreColumns(variant)` (`generate-upload-templates`) plus each builtin or custom field with `required` true (documents: any document link). It equals `EXCEL_MANDATORY_HEADERS` and `GEO_FILE_EXCEL_MANDATORY_HEADERS` for the default configuration (tested).

Before the rows, the reader checks the header row: each required column no header maps to is one file error, `common:parseFileError:missingColumn` with the column's header in the page's language (the field's label, or `common:uploadTemplate:columns:<column>` for a multi-column field), asking to download the updated template. Those columns are then left out of the per-row mandatory check, so a missing column is one message, not one per row. `loadExcelFileFarmsData` returns them as `fileErrors` and in `errorMessages`. `readExcelSource` puts them in the source's `errorMessages`, except when the file has no coordinates at all: then the without-coordinates message stays the only one, as today (`uploadSources.ts:114-126`), since it already points to method 3. `attachExcel` already rejects on `errorMessages` (`:209-218`).

### 4. Custom values

Each `attr:<key>` cell is read as the API expects (`fields.py:98-126`), and problems are row errors naming the field's label in the page's language and the row:

- empty (null, blank): left out of `attributes`; if the field is required, `mandatoryDataMissing` as for the core columns;
- `date`: `readProductionDay` (`apps/web/src/utils/productionDate.ts:27`); unreadable → `parseFileError:invalidFieldValue`, value quoted;
- `number`: a number cell as is; text must match the page locale's format, with the API's two patterns (`numbers.py:14-24`), and stays text for the API to read; anything else → `invalidFieldValue`;
- `link`: `http`/`https` URL with a host (`new URL`), else `invalidFieldValue`;
- `text` and `link`: a number cell becomes its text; text over 500 characters once trimmed, or any value over 2048, → `parseFileError:fieldTooLong`.

A row has `attributes` only when it has at least one custom value, so the default configuration's rows are exactly today's.

Alternative rejected: leaving the type checks to the API. Its 400 reaches the user as "error parsing the farms" with no field or row (`PolygonsValidationUploadDataPageContent.tsx:184-189`).

### 5. Header range

`parseExcelData` reads row 2 over the sheet's whole range (`!ref`) instead of `A1:AA3`. The data rows already span the whole sheet.

### 6. Re-reading on a country change

A source records the fields it was read with: `readWith: UploadField[] | null`, next to `readFor`. `isReadForCountry(source, country, fields)` becomes true only when `readFor === country` and, unless the fields are still loading, `readWith === fields` (same array: `DataContext` keeps one array per response). `useUploadSources` reads `useUploadFields()` and:

- while the selected country's fields load, re-reads nothing and keeps `reading` true, so the list can't be sent with rules of another country;
- once they arrive (or fail), re-reads every listed source not read with them, as it does today for the country (manual farms excepted, deleted rows kept).

`settled` keeps its country loop; a source listed before the fields arrive is then caught by the effect above.

## API contract

N/A: no route changes. The rows sent to `POST /farms/parse` may carry `attributes`, already in its contract since CAMPOS-2.

## Data shape

`FarmRow.attributes` (`apps/web/src/interfaces/FarmRow.ts`) already exists: `Record<string, string | number | null>`. Excel rows fill it as decision 4 says. Nothing is stored.

## Cross-stack wiring

The values' shape follows the API's reader (`fields.py:98-126`). No change on the API side.

## Signal tracing

N/A: no stage-to-stage signal.

## Hazards (Step 2b)

- `apps/web/src/utils/excel.ts`: a date cell read as a `Date` must become a day string before it is sent: production dates had a time zone bug fixed in #211 (`excelTemplates.test.ts:177-260`). Custom date cells use the same `readProductionDay`. A header change risks breaking downloaded templates: #85 made the export re-uploadable by reusing the template headers (`resultsExport.test.ts:264-272`), so the fixed names stay accepted.
- `apps/web/src/utils/uploadSources.ts`: a row's problems must stay by row so deleting the row drops them (5a36d99b, spec "Deleting a row drops its problems"); the new file errors are whole-file and don't belong to a row.
- `apps/web/src/components/page/uploadData/useUploadSources.ts`: the re-read must keep deleted rows and user edits made meanwhile (spec "The upload is a list of farms from several sources", `useUploadSources.ts:143-149`); an effect that re-reads on every fields change can loop if `readWith` isn't the same array as the context's.
- `apps/web/src/locales/{es,en}/common.json`: parity test; tú.
- Test files: none known.

## Risks / Trade-offs

- [The browser's number check drifts from the API's] → it is two regular expressions copied with a comment naming `numbers.py`; the API still validates, and a test pins the four formats.
- [Fields fail to load] → the reader falls back to the core rules; the API catches a required custom field, with the generic error. Rare, and the step still works.
- [A file read while the fields load is shown briefly read with no fields] → `reading` keeps the button disabled until it is re-read.

## Migration Plan

None. Without `fields.json` the default configuration reads files exactly as today.
