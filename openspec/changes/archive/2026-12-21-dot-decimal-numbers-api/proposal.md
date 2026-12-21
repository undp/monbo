## Why

A team in Colombia uploaded the Spanish template with the area `3.50` and got a 400 (`Invalid number format for locale 'es': 3.50`). `POST /farms/parse` reads a number written as text by the page's language: in Spanish only `,` is the decimal separator (`apps/api/app/utils/numbers.py:19-24`). The template's own example row writes `5.57` and `48.5` with a point (`apps/web/src/locales/es/common.json:411,417`), and a Spanish-configured Excel keeps `3.50` as text, so the rule rejects what the template teaches. The same rule silently reads `"3.500"` as 3500 in Spanish. Two conventions confuse users; the product decision is one convention for every language: **the point is the decimal separator and the comma separates thousands**.

## What Changes

- `parse_float_string` reads one format, whatever the locale: `1234.5`, `1,234.5`, `-2.5`, `1,200` (= 1200), `1.200` (= 1.2). A decimal comma (`3,50`, `1.234,5`) is invalid. Spaces are still removed.
- The production quantity, the area and custom `number` fields of `POST /farms/parse` use it; the `locale` query parameter stays, only to name field labels in error messages.
- The 400 messages say how to write the number (a point for decimals, an optional comma between thousands).
- The route's OpenAPI description stops saying the locale drives number parsing (`openapi.json` and `schema.d.ts` regenerated).
- **BREAKING** for a client that sends Spanish-formatted text numbers (`"1.234,5"`): it now gets a 400. The web stops sending them in the next two changes of this batch.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: custom `number` values read with a decimal point in every locale; a new requirement fixes the same format for the production quantity and the area.

## Non-goals

- How numbers are **shown** (tables, PDF, Excel and GeoJSON downloads) keeps the page language's format. Only input changes.
- The web readers, the manual form and the template: changes `dot-decimal-numbers-web-readers` and `dot-decimal-numbers-manual-and-template`.
- Naming the farm in the core-number 400 messages, or showing API messages in the web.
- Removing the `locale` query parameter.

## Impact

- `apps/api/app/utils/numbers.py`, `apps/api/app/modules/farms/validations.py`, `apps/api/app/modules/farms/fields.py`, `apps/api/app/modules/farms/router.py`.
- Generated contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (description text only, no shape change).
- Tests under `apps/api/tests/`. The regression and numeric baselines are unaffected: `regression_farms.xlsx` holds number cells.
