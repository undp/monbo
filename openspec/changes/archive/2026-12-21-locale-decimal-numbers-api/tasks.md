# Tasks — locale-decimal-numbers-api

Run commands from `apps/api` unless noted. Group 1 is written first.

## 1. Fix tripwires (write first, observe red on the current tree)
Files: apps/api/tests/utils/test_numbers.py, apps/api/tests/modules/farms/test_number_format.py

- [x] 1.1 Rewrite `tests/utils/test_numbers.py` for the locale rule. **Fix tripwires** (red today because `parse_float_string` takes no locale): `es` reads `"3,50"`→3.5, `"1.234,5"`→1234.5, `"1.200"`→1200, `"1 234,5"`→1234.5, `"-2,5"`→-2.5; `en` reads `"3.50"`→3.5, `"1,234.5"`→1234.5, `"1,200"`→1200; `11` and `3.5` in both. `es` rejects `"3.50"`, `"1,234.5"`, `"abc"`, `""` with `match="In Spanish, write decimals with a comma"`; `en` rejects `"3,50"`, `"1.234,5"` with `match="In English, write decimals with a point"`; `"fr"` raises `ValueError`.
- [x] 1.2 Rewrite `tests/modules/farms/test_number_format.py` (route level, keep its `farm`/`parse` helpers). **Fix tripwires**: `locale=es`, `area "3,50"` → 200 with `polygon.area == 35000.0`; `locale=es`, `area "3.50"` → 400 whose detail contains `3.50` and `In Spanish, write decimals with a comma` (the reported case); `locale=en`, `area "3.50"` → 200; `locale=es` `productionQuantity "1.234,5"` and `locale=en` `"1,234.5"` → 1234.5. **Regression guard**: `locale=es`, `productionQuantity 3.5` (JSON) → 3.5. Minimal mutant (post-change tree): `--find 'value = value.replace(",", ".")' --replace 'value = value'` in `app/utils/numbers.py` (adapt `--find` to the exact restored line) → `"3,50"` in `es` turns red.

## 2. Restore the locale rule
Files: apps/api/app/utils/numbers.py, apps/api/app/modules/farms/validations.py, apps/api/app/modules/farms/fields.py, apps/api/app/modules/farms/router.py, apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 2.1 `app/utils/numbers.py`: Decisions 1–2.
- [x] 2.2 `validations.py` and `fields.py`: Decision 3 (compare with `git show b9cf55e6:apps/api/app/modules/farms/validations.py` and `…/fields.py`; keep `from e`). Docstrings say the number format follows the locale.
- [x] 2.3 `router.py`: Decision 4. From the repo root, `pnpm contracts`; commit both generated files.

## 3. Tests the batch-1 commit changed
Files: apps/api/tests/modules/farms/test_parse_fields.py, apps/api/tests/modules/farms/test_point_area.py

- [x] 3.1 `test_parse_fields.py`: the normalized-values case sends `peso` `"1.234,5"` with `locale=es` again (upload-fields "Normalized values"); the number tests of `TestNumber` follow the locale (compare with `git show b9cf55e6:apps/api/tests/modules/farms/test_parse_fields.py`), including "A number in the wrong locale" (`locale=en`, `"1.234,5"` → 400 naming `F04` and `peso`).
- [x] 3.2 `test_point_area.py`: `"0.0"` back to `"0,0"` (sent with `locale="es"`).

## 4. Verify
Files: (none written)

- [x] 4.1 From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`. All green; no baseline regenerated.
- [x] 4.2 Run the mutant of 1.2 with `falsify.mjs` and record it red.
