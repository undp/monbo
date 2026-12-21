## Context

Before this PR (`b9cf55e6`), `apps/api/app/utils/numbers.py` read text numbers per locale:

```python
# en: 1,234.56 | 1234.56 | 1,234 | 1234
r"^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$"   # then remove ","
# es: 1.234,56 | 1234,56 | 1.234 | 1234
r"^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$"    # then remove ".", "," -> "."
```

and raised `ValueError(f"Invalid number format for locale '{locale}': {value}")`, or `Unsupported locale` for any other. Commit `21c771ff` replaced it with one dot-decimal format and dropped the `locale` argument from `validate_production_quantity`, `validate_area` (`apps/api/app/modules/farms/validations.py`) and `_read_value` / `_read_number` (`apps/api/app/modules/farms/fields.py`). `git show b9cf55e6:<path>` gives each file as it was.

## Decisions

1. **Restore the locale rule exactly**: the two regexes above, spaces removed first, `int`/`float` taken as they are, `ValueError` for an unsupported locale (the route validates the locale before, `validate_locale`). Keep them as a module-level `NUMBER_FORMATS: dict[str, re.Pattern[str]]` so the web's copy (`NUMBER_FORMATS` in `apps/web/src/utils/fieldValues.ts`) is easy to compare.
2. **The message says why.** An invalid text number raises
   - `es`: `Invalid number format for locale 'es': {value}. In Spanish, write decimals with a comma and, optionally, a point between thousands (1.234,5)`;
   - `en`: `Invalid number format for locale 'en': {value}. In English, write decimals with a point and, optionally, a comma between thousands (1,234.5)`.
   The callers keep their prefixes (`Production quantity must be a valid number: …`, `Area must be a valid number: …`, the custom field's `must be a valid number`), chained `from e`.
3. **Signatures** go back to taking `locale`: `validate_production_quantity(production_quantity, locale)`, `validate_area(area, locale)`, `_read_value(raw, field, locale, fail)`, `_read_number(raw, field, locale, fail)`; `parse_farms_validation` passes its `locale`. Keep the `from e` chaining added in this PR.
4. **Route docs.** `locale` Query description: `Locale of text numbers and of the field labels in error messages: 'es' reads 1.234,5, 'en' reads 1,234.5`. The docstring's raises list says "Invalid number formats for the given locale" and step 2 "Parses and validates all numeric values according to the locale". `pnpm contracts` regenerates both files.

### Rejected alternatives

- **`git revert` of the batch-1 commits**: it would also delete the archived changes under `openspec/changes/archive/`, which are immutable; a forward change keeps the history honest.
- **Accept both separators**: the user's decision is one rule per language.

## API contract

`POST /farms/parse`: request, response and 400 shape unchanged; the `locale` parameter's description changes. Commit the model change (none), `openapi.json` and `schema.d.ts` together.

## Hazards (per touched file)

- `apps/api/app/utils/numbers.py`: used only by `validations.py` and `fields.py` (`grep -rn parse_float_string app`); a huge number (`"1" * 400`) must stay a 400 (`fields.py`, upload-fields "A number too large": `OverflowError` is caught).
- `apps/api/app/modules/farms/validations.py`: every 400 stays a 400 chained `from e`; order of checks unchanged.
- `apps/api/tests/modules/farms/test_point_area.py`: the deforestation-analysis spec still says `"0,0"` is a zero area in Spanish; the batch-1 edit to `"0.0"` goes back to `"0,0"`.
- `apps/api/tests/regression/`: the regression farms send JSON numbers (`regression_farms.xlsx` read by the generator); unaffected. Don't regenerate anything.

## Signal tracing

- **Emitter:** `parse_float_string` raising `ValueError` with the locale's hint.
- **Consumer:** `validate_area`, `validate_production_quantity`, `_read_number` → 400; the web shows it through `parse-refusal-messages-web`.
- **State change:** none.
- **External record:** none.
