# Tasks — dot-decimal-numbers-api

Groups 1–3 write disjoint file sets. Run every command from `apps/api` unless noted.

## 1. Fix tripwires at the route (write first, observe red)
Files: apps/api/tests/modules/farms/test_number_format.py

- [x] 1.1 Create `tests/modules/farms/test_number_format.py`, posting to `/farms/parse` with a `TestClient` and a minimal valid point farm (copy the farm builder of `tests/modules/farms/test_point_area.py`). **Fix tripwires**, each observed red with `uv run pytest tests/modules/farms/test_number_format.py` on the pre-change tree before group 2:
  - `locale=es`, `area` `"3.50"` → 200 and `polygon.area == 35000.0` (the reported file: pre-change 400);
  - `locale=es`, `productionQuantity` `"1.200"` → 200 and production quantity `1.2` (pre-change 1200);
  - `locale=es`, `productionQuantity` `"1,234.5"` → 1234.5 (pre-change 400);
  - `locale=es`, `area` `"3,50"` → 400, `detail` contains `3,50` and `Write decimals with a point` (pre-change 200 with 3.5 ha).
- [x] 1.2 In the same file, **regression guard**: `locale=en`, `productionQuantity` `"1,234.5"` → 1234.5. Minimal mutant (post-change tree): `--find 'float(text.replace(",", ""))' --replace 'float(text.replace(",", "."))'` in `app/utils/numbers.py` → red.

## 2. One number format
Files: apps/api/app/utils/numbers.py, apps/api/tests/utils/test_numbers.py

- [x] 2.1 Rewrite `app/utils/numbers.py` as design.md "Decisions" 1–2: a module-level `NUMBER_FORMAT = re.compile(r"^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$")`; `parse_float_string(value: str | float | int) -> float` returns `float(value)` for int/float, sets `text = value.replace(" ", "")`, raises `ValueError(f"Invalid number format: {value}. Write decimals with a point (3.5) and, optionally, a comma between thousands (1,234.5)")` when `NUMBER_FORMAT.fullmatch(text)` fails, and returns `float(text.replace(",", ""))`. No `locale` parameter.
- [x] 2.2 Create `tests/utils/test_numbers.py` (**regression guards**), parametrized: `"3.50"`→3.5, `"0.85"`→0.85, `"1234.5"`→1234.5, `"1,234.5"`→1234.5, `"1,234,567.25"`→1234567.25, `"1.200"`→1.2, `"1,200"`→1200.0, `"-2.5"`→-2.5, `"1 234.5"`→1234.5, `11`→11.0, `3.5`→3.5; invalid (raises `ValueError` whose text has `Write decimals with a point`): `"3,50"`, `"1.234,5"`, `"1,23"`, `"1.2.3"`, `"abc"`, `""`, `","`. Mutants (post-change tree, `app/utils/numbers.py`), each must turn the file red:
  - `--find 'value.replace(" ", "")' --replace 'value'` (spaces);
  - `--find 'Write decimals with a point' --replace 'Write decimals'` (message);
  - `--find '(,\d{3})*' --replace '(,\d{2,3})*'` (thousands groups: `"1,23"` must stay invalid).

## 3. Callers and contract text
Files: apps/api/app/modules/farms/validations.py, apps/api/app/modules/farms/fields.py, apps/api/app/modules/farms/router.py, apps/api/openapi.json, apps/web/src/api/schema.d.ts, apps/api/tests/modules/farms/test_parse_fields.py, apps/api/tests/modules/farms/test_point_area.py

- [x] 3.1 `validations.py`: `validate_production_quantity(production_quantity)` and `validate_area(area)` without `locale`; update their docstrings and the call sites in `parse_farms_validation` (`validations.py:316,335`); chain `validate_production_quantity`'s `HTTPException` with `from e`.
- [x] 3.2 `fields.py`: `_read_number(raw, field, fail)` without `locale`; keep `locale` wherever it still names labels (`fields.py:54`).
- [x] 3.3 `router.py`: `locale`'s `Query` description → `"Language of the field labels in error messages: 'en' or 'es'"`; docstring: `locale` describes labels, the raises list says "Invalid number formats (text numbers use a decimal point in every locale)", step 2 says numeric values are parsed with a decimal point. From the repo root run `pnpm contracts` and keep both regenerated files.
- [x] 3.4 `tests/modules/farms/test_parse_fields.py`: replace `test_reads_the_request_locale` (lines 259-272) with a test that `"1,234.5"` reads 1234.5 under both `es` and `en`, and that `"1.234,5"` answers 400 naming `F04`/`peso` under `es` (spec scenario "A number with a decimal comma"); change the `"peso": "1.234,5"` body at line 144 to `"1,234.5"` and keep its expected 1234.5.
- [x] 3.5 `tests/modules/farms/test_point_area.py`: in the parametrize of line 55 replace `"0,0"` with `"0.0"`.

## 4. Verify
Files: (none written)

- [x] 4.1 From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`. All green, including `tests/test_numeric_baseline.py` and `tests/regression/` unchanged (no baseline regeneration).
- [x] 4.2 Run each mutant of 1.2 and 2.2 with `falsify.mjs` and record that each turns its test red.
