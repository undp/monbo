## 1. Model and validation

Globs: apps/api/app/models/farms.py, apps/api/app/modules/farms/validations.py, apps/api/app/utils/farms.py

- [x] 1.1 Add `ProductionPeriod` (`start: date`, `end: date`) to `app/models/farms.py`; replace `productionDate` with `productionPeriod: ProductionPeriod` in `FarmData` and `PreProcessedFarmData`; add `productionDateEnd: Optional[str] = None` to `InputFarmData`.
- [x] 1.2 In `app/modules/farms/validations.py`, add `ISO_DAY`, `DAY_FIRST`, `parse_production_day` and `validate_production_period` as in design.md decision 2 (with `day, month, year = match.groups()` and `if end < start:` literally), remove `validate_production_date`, and call `validate_production_period(str(farm.id), farm.productionDate, farm.productionDateEnd)` in `parse_farms_validation`. Update its docstring's list of 400 causes.
- [x] 1.3 In `app/utils/farms.py`, build `FarmData` with `productionPeriod=farm.productionPeriod`.

## 2. Contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 2.1 Run `pnpm contracts` from the repo root; `uv run python -m app.openapi --check` passes from `apps/api`.

## 3. Tests

Globs: apps/api/tests/**

Groups 1–2 and 3 write disjoint files.

- [x] 3.1 New `tests/modules/farms/test_production_period.py`, unit tests of `parse_production_day`: `2024-03-05` and `05/03/2024` and ` 5/3/2024 ` → `date(2024, 3, 5)`; `31/02/2024`, `2024-13-01`, `03/25/2024`, `March 2024`, `2024/03/05`, `` → `ValueError`. **Fix tripwire** (red pre-change: the function doesn't exist). Mutant on the post-change tree: `--file apps/api/app/modules/farms/validations.py --find "day, month, year = match.groups()" --replace "month, day, year = match.groups()" --test tests/modules/farms/test_production_period.py` → red.
- [x] 3.2 Same file, `/farms/parse` through `TestClient` (as `test_parse_origin.py` does): a range `2024-01-01` + `30/06/2024` → `productionPeriod == {"start": "2024-01-01", "end": "2024-06-30"}`; `25/11/2024` without end, and with end `""` and with end equal to the start → `start == end == "2024-11-25"`. **Fix tripwire** (red pre-change: no `productionPeriod`).
- [x] 3.3 Same file: end before start for farm `F01` → 400 whose `detail` contains `F01`; `productionDate` `March 2024` for `F02` → 400 whose `detail` contains `F02`, `yyyy-mm-dd` and `dd/mm/yyyy`; a 500-char invalid date → 400 whose detail is shorter than 200 chars. **Fix tripwire** (pre-change the API answers 200). Mutant for the order check: `--find "if end < start:" --replace "if False:" --test tests/modules/farms/test_production_period.py` → red.
- [x] 3.4 Move every existing API test that reads `productionDate` from a `FarmData` response to `productionPeriod` (grep `productionDate` under `apps/api/tests`); requests keep sending `productionDate`.
- [x] 3.5 The test helpers that mimic the web's Excel reader send a date cell as a day, as the web does after change 2: in `tests/modules/farms/test_upload_examples.py` (`_excel_rows`) and `tests/regression/pipeline.py` (`read_farm_rows`, `:91-92`), a `datetime` becomes `value.date().isoformat()` and a `date` stays `value.isoformat()`. Today the examples' date cells are sent as `2025-04-25T00:00:00`, which the new rule rejects. `regression_farms.xlsx` holds the text `2025-01-15`, so its expected results don't move.
- [ ] 3.6 From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check` all pass. `tests/test_numeric_baseline.py` and `tests/regression/` must pass unchanged: never regenerate them for this change.
