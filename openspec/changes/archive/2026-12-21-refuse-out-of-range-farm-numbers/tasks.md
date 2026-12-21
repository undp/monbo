## 1. API: grammar and range refusals

Globs: apps/api/app/utils/numbers.py, apps/api/app/modules/farms/validations.py, apps/api/app/models/farms.py, apps/api/tests/modules/farms/test_number_format.py, apps/api/tests/modules/farms/test_parse_refusals.py, apps/api/tests/utils/test_numbers.py

- [x] 1.1 Write the fix tripwires first and see them red on the unchanged tree, in `apps/api/tests/modules/farms/test_number_format.py` (reuse its `parse` helper): `area="0.500"` with `es` → 400 `invalid_area` with the Spanish hint; `productionQuantity="0,500"` with `en` → 400 `invalid_production_quantity`; `area="-3"` → 400 `area_out_of_range` with `params == {"farmId": "F1", "value": "-3"}`; `area="9"*400` → 400 `area_out_of_range` with `value` of 40 characters; `productionQuantity="9"*400` → 400 `production_quantity_out_of_range`; `productionQuantity=-5` (JSON) → 400 `production_quantity_out_of_range`.
- [x] 1.2 Regression guards in the same file: `area="0,5"` (es) and `area="0.5"` (en) → 200 with area 5000.0 m²; `area=0` with `productionQuantity=0` → 200 with the default point area and `production == 0`; `area="1.234,5"` (es) still reads.
- [x] 1.3 In `apps/api/app/utils/numbers.py`, change the grouped alternative of both `NUMBER_FORMATS` patterns to start with `[1-9]\d{0,2}`; update the docstring if it describes the grammar.
- [x] 1.4 Add `area_out_of_range` and `production_quantity_out_of_range` to `ParseRefusalCode` in `apps/api/app/models/farms.py`.
- [x] 1.5 In `apps/api/app/modules/farms/validations.py`, after parsing in `validate_area` and `validate_production_quantity`, refuse a value that is not `math.isfinite` or is `< 0` with the new codes, params `farmId` and `value=str(raw)[:MAX_ECHOED_DATE]`, message "Farm {farm_id}: area must be a positive, finite number: {value}" (and the production quantity counterpart). Area 0 still returns `None`.
- [x] 1.6 Extend the every-code test in `apps/api/tests/modules/farms/test_parse_refusals.py` with one case per new code, so it keeps covering every member of `ParseRefusalCode`.
- [x] 1.7 Run `pnpm contracts` from the root and keep `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` in this commit. From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`. Never regenerate the regression suite or the numeric baseline.

Shape the coder writes, so the mutants apply: in each validator, `if not math.isfinite(parsed) or parsed < 0:` (name the variable `parsed` in both).

Minimal mutants (run `falsify.mjs` on the post-change tree; each must turn its test red):
- Grammar, regression guard of the fix (`"0.500"` es test): `--file apps/api/app/utils/numbers.py --find '"^-?[1-9]\d{0,2}(\.\d{3})*' --replace '"^-?\d{1,3}(\.\d{3})*' --test tests/modules/farms/test_number_format.py` (match the literal as written in the file).
- Finite check (400-nines area test): `--file apps/api/app/modules/farms/validations.py --find 'not math.isfinite(parsed) or ' --replace '' --test tests/modules/farms/test_number_format.py`; if the literal occurs in both validators, mutate the area one by including its surrounding line.
- Sign check (`-3` area test): `--find 'parsed < 0' --replace 'parsed < -3'` in the same file, same test.

All the 1.1 tests are fix tripwires: each must be red on the unchanged tree before the fix. The 1.2 tests are regression guards: green before and after.

## 2. Web: texts for the new codes

Globs: apps/web/src/utils/parseRefusalMessage.ts, apps/web/src/utils/parseRefusalMessage.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json, apps/web/src/api/schema.d.ts

Group 2 is disjoint from group 1 except `apps/web/src/api/schema.d.ts`, which group 1 regenerates.

- [x] 2.1 Add both codes to `PARSE_REFUSAL_CODES` in `apps/web/src/utils/parseRefusalMessage.ts`.
- [x] 2.2 Add `parseRefusals.area_out_of_range` and `parseRefusals.production_quantity_out_of_range` to `locales/es/common.json` and `locales/en/common.json` with the texts of design.md, decision 4.
- [x] 2.3 In `apps/web/src/utils/parseRefusalMessage.test.ts`, add: Spanish `area_out_of_range` for `F02`/`-3` → exactly «La superficie de la parcela F02 (-3) debe ser un número positivo y finito.»; English `production_quantity_out_of_range` for `F02`/`-5` → exactly "The production quantity of farm F02 (-5) must be a positive, finite number."
- [x] 2.4 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm exec vitest run src/utils/parseRefusalMessage.test.ts src/locales`.
