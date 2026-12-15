## Why

The Excel reader knows one fixed set of columns: it recognizes a header only by its fixed es/en names (`headerKeywordsMappings`, `apps/web/src/utils/excel.ts:577-604`), takes the required columns from two constants (`EXCEL_MANDATORY_HEADERS` and `GEO_FILE_EXCEL_MANDATORY_HEADERS`, `:757-773`) and reads the headers in `A1:AA3` (`:934`), so it never sees a 28th column. With per-country fields (CAMPOS-1, #248) and `attributes` in the contract (CAMPOS-2, #252), the template a country downloads (change `generate-upload-templates`) can hold renamed builtins and up to 10 custom fields that the reader ignores, and a required custom field left empty only fails at `POST /farms/parse`, whose 400 the web shows as a generic error (`apps/web/src/api/farms.ts:23-25`, `PolygonsValidationUploadDataPageContent.tsx:184-189`). This is CAMPOS-4 of undp/monbo#236 (sub-issue undp/monbo#240), part two.

## What Changes

- The reader takes the selected country's fields:
  - a header is recognized by today's es/en names of the core and builtin columns (always, so templates downloaded before keep working), by the country's current es/en labels of `region` and `association`, and by a custom field's `key` or its es/en labels; case, surrounding spaces and repeated inner spaces don't matter;
  - the required columns are D14's core ones (producer, crop type, production quantity and unit, production date; the coordinates for method 1; the ID for method 3) plus each builtin or custom field whose `required` is true;
  - a custom field's values go to the row's `attributes`, by `key`;
  - a column of a disabled or unknown field is ignored;
  - the headers are read over the sheet's whole width, not `A1:AA3`.
- A required column missing from the file is one error for the file, which names the column and asks to download the updated template (es/en), instead of one error per row.
- A custom value is checked in the browser with the API's rules: required, `number` in the page's locale, `date` as `dd/mm/aaaa` or `aaaa-mm-dd`, `link` as `http(s)`, length caps; a date cell becomes `yyyy-mm-dd` and a number cell in a text or link field becomes text.
- When the country changes, the listed files are read again with the new country's fields, once they arrive; while they load, the list counts as being read and can't be sent.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: the list is read again when the selected country's fields change; the Excel reader follows the country's fields.

## Non-goals

- The template itself: change `generate-upload-templates`.
- Geo files' attributes and the manual form: CAMPOS-5. A geo file joined to an Excel (method 3) is in scope only for its Excel.
- The Excel and GeoJSON exports: CAMPOS-8.
- New API validation: CAMPOS-2 already validates every farm.

## Impact

- `apps/web/src/utils/excel.ts`: header matching, required columns, `attributes`, header range, missing-column error.
- `apps/web/src/utils/uploadSources.ts` and `apps/web/src/components/page/uploadData/useUploadSources.ts`: the fields in the read context and in a source's staleness.
- `apps/web/src/locales/{es,en}/common.json`: the missing-column and custom-value messages.
- Tests beside each file.
- No API change, no contract change.
