## Why

The upload templates are four static files (`apps/web/public/files/m1-upload-file-template{,-geo}-{es,en}.xlsx`), the same for every country. Since CAMPOS-1 (#248) each country has its own upload fields (`GET /fields`, loaded into `DataContext` and read through `useUploadFields()`), so a country that adds a field, makes one required, renames region or association, or disables one needs a template that shows it. This is CAMPOS-4 of undp/monbo#236 (sub-issue undp/monbo#240). This first change builds the template from the fields; `download-country-template` offers it, `retire-static-templates` takes the static files out of `public/`, and `read-excel-by-country-fields` reads it.

## What Changes

- A function builds a country's template from its fields, a variant (method 1, with coordinates; method 3, without them and with a required ID) and a language:
  - row 1 marks the required columns ("OBLIGATORIO" / "MANDATORY");
  - row 2 has the headers, in the order of the country's fields;
  - row 3 has an example: today's for the core and builtin columns; for a custom field its `example` in that language, or a hint for its type;
  - a disabled field has no column.
- The workbook keeps the static files' look: header fills, borders, and text-formatted date cells so Excel doesn't turn a typed date into a number (the reason for #211 and #228).
- Every fixed column header and example is an i18n key, so nothing reads the static files to know them. The results export (`apps/web/src/utils/resultsExport.ts:94-99`) takes its three header rows from those keys instead of fetching the static template, with the same output. That is the minimum CAMPOS-8 needs from this unit; CAMPOS-8 will order the export by the country's fields.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: the upload template is generated from the selected country's fields.

## Non-goals

- Offering the template in the step and on the start page: change `download-country-template`.
- Moving the static files: change `retire-static-templates`.
- The reader: change `read-excel-by-country-fields`.
- Geo files and the manual form (CAMPOS-5); the export's column order (CAMPOS-8).
- Dropdowns or cell validation inside the template.

## Impact

- New `apps/web/src/utils/uploadTemplate.ts` and its test.
- `apps/web/src/utils/resultsExport.ts` and its test: header rows from i18n.
- `apps/web/src/locales/{es,en}/common.json`: the mandatory mark, every column's header and example, and the type hints.
- No API change, no contract change, no new dependency (`exceljs` is already used: `apps/web/src/utils/excel.ts:2`).
