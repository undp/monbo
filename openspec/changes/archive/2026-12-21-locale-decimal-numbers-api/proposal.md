## Why

The first commits of this PR made `POST /farms/parse` read text numbers with a decimal point in every locale (archived change `2026-12-21-dot-decimal-numbers-api`). The user reverted that decision: Monbo goes back to the locale rule it had before, where a Spanish request reads a decimal comma (`3,50`, `1.234,5`) and an English one a decimal point (`3.50`, `1,234.5`). What was wrong with the old behaviour is that a refusal didn't say why: the reported Excel's `3.50`, sent in Spanish, came back as `Area must be a valid number: Invalid number format for locale 'es': 3.50`, which the web replaced with a generic notice. This change restores the rule and makes the API's message say how the request's locale writes decimals. The web shows the reason in the user's language in `parse-refusal-messages-web`.

## What Changes

- `parse_float_string(value, locale)` (`apps/api/app/utils/numbers.py`) reads text numbers in the format of `locale` again, as before this PR: `es` `1.234,5`, `en` `1,234.5`. JSON numbers are taken as they are.
- An invalid text number's message quotes the value and says how the locale writes decimals (`In Spanish, write decimals with a comma and, optionally, a point between thousands (1.234,5)` / the English mirror).
- `validate_production_quantity`, `validate_area` and the custom `number` reader take the locale again; the route's `locale` parameter is described as the number format and the labels' language.
- `openapi.json` and `schema.d.ts` regenerated (the parameter's description).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: "Text numbers are written with a decimal point" is replaced by "Text numbers follow the request's locale"; the custom `number` rule and its scenarios go back to the locale.

## Non-goals

- The web readers, the manual form and the template: change `locale-decimal-numbers-web`.
- Coded refusals: change `parse-refusal-codes-api`, which builds on this one.
- How numbers are displayed (tables, PDF, downloads): unchanged.

## Impact

- `apps/api/app/utils/numbers.py`, `apps/api/app/modules/farms/validations.py`, `apps/api/app/modules/farms/fields.py`, `apps/api/app/modules/farms/router.py`.
- Generated contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (description only).
- Tests: `tests/utils/test_numbers.py`, `tests/modules/farms/test_number_format.py`, `tests/modules/farms/test_parse_fields.py`, `tests/modules/farms/test_point_area.py`.
