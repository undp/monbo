## Context

`parse_float_string(value, locale)` (`apps/api/app/utils/numbers.py:4-28`) returns ints and floats as they are and reads strings with one regex per locale: `en` accepts `1,234.56`/`1234.56` (line 16), `es` accepts `1.234,56`/`1234,56` (line 21). Callers:

- `validate_production_quantity(production_quantity, locale)` (`apps/api/app/modules/farms/validations.py:176-189`), which raises the 400 without `from e`;
- `validate_area(area, locale)` (`validations.py:236-262`), source of the reported `Area must be a valid number: Invalid number format for locale 'es': 3.50`;
- `_read_number(raw, field, locale, fail)` (`apps/api/app/modules/farms/fields.py:123-130`), reached through `_read_value` (`fields.py:102-107`), for custom `number` fields.

`locale` is still needed elsewhere: `fields.py:54` names a field by `field['label'][locale]` in messages, and `validate_locale` (`validations.py:39-46`) checks it. The route documents it as "Locale for number parsing" (`apps/api/app/modules/farms/router.py:18-20,29,39,46`), and that text is in `openapi.json` and `schema.d.ts:541-558`.

## Goals / Non-Goals

**Goals:** one number format for text in every locale; clear 400 messages; contract text that says what `locale` does now.

**Non-Goals:** see the proposal. Display formatting is untouched.

## Decisions

1. **Format.** After removing spaces, a text number SHALL match `^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$` (the current `en` regex, `numbers.py:16`), then commas are removed. `parse_float_string(value: str | float | int) -> float` loses its `locale` parameter. `"1.200"` is 1.2 and `"1,200"` is 1200, with no ambiguity rule (user decision: one rule, no exceptions).
2. **Error text.** `ValueError(f"Invalid number format: {value}. Write decimals with a point (3.5) and, optionally, a comma between thousands (1,234.5)")`. The existing prefixes ("Area must be a valid number: …", "Production quantity must be a valid number: …", the custom-field `fail(...)`) stay.
3. **Callers drop `locale` only where it was used for numbers.** `validate_production_quantity(production_quantity)` and `validate_area(area)`; `_read_number(raw, field, fail)`. `_read_value` keeps whatever else it needs. `validate_production_quantity` adds `from e`.
4. **Contract text.** `locale`'s `Query` description becomes "Language of the field labels in error messages: 'en' or 'es'"; the docstring's number-parsing lines say text numbers use a decimal point in every locale. Regenerate with `pnpm contracts` and commit `openapi.json` and `schema.d.ts` together.

### Rejected alternatives

- **Keep per-locale parsing and also accept the point** when unambiguous: still two conventions, and `"3.500"` stays a silent 3500 in Spanish. Rejected by the user.
- **Keep an ambiguity rule** for `1.200`/`1,200`: the user chose to accept them by the rule.
- **Remove the `locale` parameter**: it still picks the label language of messages.

## API contract

`POST /farms/parse?locale=en|es`, body `list[InputFarmData]`, response `list[FarmData]`: shape unchanged. Behaviour change: a text number with a decimal comma answers 400 in both locales; a text number with a decimal point answers 200 in both. Only the OpenAPI description strings change.

Data shape: N/A, no model field changes. Cross-stack wiring: N/A for this change; the web stops sending Spanish-formatted text in the next changes.

## Hazards (per touched file)

- `apps/api/app/utils/numbers.py`: no known hazard; untouched since the monorepo move (`316206b2`, #54).
- `apps/api/app/modules/farms/validations.py`: a 400 not chained with `from exc` (CLAUDE.md, API conventions); `validate_production_quantity` misses it today (`validations.py:185-189`).
- `apps/api/app/modules/farms/fields.py`: a non-finite or huge number must stay a 400, never a 500 (`fields.py:126-129`, upload-fields spec "A number too large").
- `apps/api/app/modules/farms/router.py`: a docstring change alters `openapi.json`; CI fails both jobs when the generated files are stale (CLAUDE.md, "The Pydantic models are the contract").
- `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`: generated; never edited by hand.
- `apps/api/tests/modules/farms/test_point_area.py`: parametrizes `"0,0"` with `locale="es"` (line 55-56), which becomes invalid.
- `apps/api/tests/modules/farms/test_parse_fields.py`: `test_reads_the_request_locale` (lines 259-272) pins per-locale reading.

## Risks / Trade-offs

- A Spanish user who writes `1.200` meaning 1200 gets 1.2 with no error (accepted by the user). The template example (third change) shows the format.
- An external client sending `"1.234,5"` gets a 400. The only client is the web, updated in this batch.

## Signal tracing

N/A: the change emits no new marker, label or state; it changes how an existing 400 is triggered and worded.
