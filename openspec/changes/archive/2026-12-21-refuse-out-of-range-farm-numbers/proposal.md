## Why

`POST /farms/parse` turns three kinds of bad numbers into silently wrong data, which in Monbo becomes audit evidence:

- In Spanish, `"0.500"` is read as 500, because `NUMBER_FORMATS["es"]` (`apps/api/app/utils/numbers.py:4`) lets the first group of a grouped number be `0`. In English `"0,500"` is read as 500 the same way.
- A text of more than 308 digits parses to `inf` (`float(...)` in `parse_float_string`, `apps/api/app/utils/numbers.py:44`). `validate_area` and `validate_production_quantity` (`apps/api/app/modules/farms/validations.py:184`, `:260`) never check finiteness, so the farm is answered with 200 and its area or production quantity comes out as `null`, the "could not be computed" sentinel.
- A negative area reaches `get_point_area_and_radius` and fails with the generic `polygon_generation_error` ("math domain error"); a negative production quantity is accepted as it is (`-5 kg`).

## What Changes

- In both locales, the first group of a grouped number SHALL be 1–3 digits without a leading zero. `"0.500"` in Spanish and `"0,500"` in English become a format error with the existing locale hint; `"0,5"` (es) and `"0.5"` (en) keep working.
- Two new refusal codes, `area_out_of_range` and `production_quantity_out_of_range`, for a negative or non-finite area or production quantity, text or JSON number. Zero keeps its meaning: area 0 means "use the default point area" and production quantity 0 is accepted.
- The web translates both codes: «La superficie de la parcela {{farmId}} ({{value}}) debe ser un número positivo y finito.» and the same for the production quantity.

## Capabilities

### New Capabilities

### Modified Capabilities

- `upload-fields`: the locale grammar of text numbers forbids a leading zero in the first group of thousands; a negative or non-finite area or production quantity is refused with its own code.
- `farm-upload`: the refusal notice has a message for the two new codes.

## Impact

- API: `apps/api/app/utils/numbers.py`, `apps/api/app/modules/farms/validations.py`, `apps/api/app/models/farms.py` (`ParseRefusalCode`). Contract change: `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` regenerated with `pnpm contracts`.
- Web: `apps/web/src/utils/parseRefusalMessage.ts` (`PARSE_REFUSAL_CODES`), `apps/web/src/locales/{es,en}/common.json` (`parseRefusals`). The web's own grammar copy (`NUMBER_FORMATS` in `apps/web/src/utils/fieldValues.ts:51`) changes in the next change, `mark-out-of-range-numbers-in-rows`.
- Custom `number` fields also use `parse_float_string`, so their grammar tightens the same way; their non-finite check (`_read_number`, `apps/api/app/modules/farms/fields.py:145-152`) stays as it is and negatives stay allowed there.
