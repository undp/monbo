## Why

A geo file's text number `"1.200"` is read as 1.2 without a warning (`apps/web/src/utils/geoFile.ts:162-164`, applied to the production quantity and the area at `:300-301` and to custom number fields at `:269`). The Excel reader has the same gap with text cells, read in the page's locale: `"1.200"` is 1.2 in English and `"1,200"` is 1.2 in Spanish (`apps/api/app/utils/numbers.py:14-24`). A number read wrong reaches the report as evidence, which is worse than an error. Decision D17 (undp/monbo#236), option a.

## What Changes

- A text number with a single separator (`.` or `,`) followed by exactly three digits, after one to three digits that don't start with 0 (`"1.200"`, `"12,500"`), is ambiguous: it is not converted, and its row gets an error that names the field, the value and the row (or feature), and asks to write the number without a thousands separator.
- It applies to the production quantity, the area and the custom `number` fields, in geo files (methods 2 and 3's geo attributes) and in Excel text cells (methods 1 and 3).
- A number cell or a JSON number is never ambiguous. Plain decimals (`"1200.5"`, `"1.5"`, `"0.500"`) and numbers with two separators (`"1.200,5"`, `"1,200.5"`) are read as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: a new requirement, "Ambiguous text numbers are rejected".

## Non-goals

- The manual farm form, whose numbers are typed in number inputs.
- The API: `POST /farms/parse` keeps reading text numbers in the request's locale. The browser is the reader that sees the file.
- Numbers outside the production quantity, the area and custom `number` fields.
- The upload examples: `generate-excel-upload-examples` and `generate-geojson-upload-example`.

## Impact

- `apps/web/src/utils/fieldValues.ts`, `geoFile.ts`, `excel.ts` and their tests.
- `apps/web/src/locales/{es,en}/common.json`: one message for each reader.
- No API, contract or generated file change.
