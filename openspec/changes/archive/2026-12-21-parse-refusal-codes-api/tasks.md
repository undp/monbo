# Tasks — parse-refusal-codes-api

Run commands from `apps/api` unless noted. Group 1 is written first; groups 2–4 write disjoint files.

## 1. Fix tripwires at the route (write first, observe red)
Files: apps/api/tests/modules/farms/test_parse_refusals.py

- [x] 1.1 Create `tests/modules/farms/test_parse_refusals.py` with a `TestClient` posting to `/farms/parse` (reuse the farm builders of `test_number_format.py` / `test_parse_fields.py`). **Fix tripwires**, each observed red with `uv run pytest tests/modules/farms/test_parse_refusals.py` on the pre-change tree (today `detail` is a string or the old dict):
  - the spec's reported open ring (`OPEN-RING-01`, GeoJSON, 4 positions, last ≠ first) → 400, `detail.code == "open_ring"`, `detail.params == {"farmId": "OPEN-RING-01"}`, `"OPEN-RING-01" in detail.message`;
  - WKT `POLYGON ((0 0, 1 0, 1 1, 0 1))` for `F01` → `open_ring`, farmId `F01`;
  - `locale=es`, `area` `"3.50"` for `F02` (the reported Excel's value) → `invalid_area`, params `{"farmId": "F02", "value": "3.50"}`, and `message` contains `In Spanish, write decimals with a comma` (from `locale-decimal-numbers-api`);
  - `productionQuantity` `"abc"` → `invalid_production_quantity` with `value`;
  - CO with required custom `lote` ("Lote"), `locale=es`, no `lote` → `field_required`, params `{"farmId", "key": "lote", "field": "Lote"}` (use the CO layout fixture of `test_parse_fields.py`);
  - two farms with ID `F04` → `duplicate_ids`, `params.ids == "F04"`;
  - WKT `POINT (200 10)` for `F05` → `coordinates_out_of_range`, `params.lng == 200`;
  - a `Point` geometryType with polygon coordinates → `geometry_type_mismatch` with `declared`/`actual`;
  - `[[1, 2, 3]]`-style unreadable GeoJSON → `invalid_coordinates`;
  - an end date before the start → `production_end_before_start` with ISO `start`/`end`;
  - a document URL `javascript:alert(1)` → `invalid_document_url`;
  - country `"XX"` → `invalid_country`.
- [x] 1.2 Same file, **regression guards**: every 400 above has exactly the keys `code`, `message`, `params`; a valid farm still answers 200. Minimal mutant (post-change tree): `--find '"closed linestring"' --replace '"closed ring"'` in `app/utils/farms.py` → the WKT open-ring test turns red.

## 2. Model, helper and route contract
Files: apps/api/app/models/farms.py, apps/api/app/modules/farms/refusals.py, apps/api/app/modules/farms/router.py, apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 2.1 `app/models/farms.py`: `ParseRefusalCode`, `ParseRefusal`, `ParseRefusalResponse` per design.md Decision 1, with the codes of Decision 3.
- [x] 2.2 New `app/modules/farms/refusals.py` with `refuse(...)` (Decision 2).
- [x] 2.3 `router.py`: `responses={400: {"model": ParseRefusalResponse}}` on `parse_farms`; docstring's raises list says each 400 is a coded refusal (`code`, `message`, `params`). From the repo root run `pnpm contracts`; commit both generated files.

## 3. Coded refusals at every site
Files: apps/api/app/modules/farms/validations.py, apps/api/app/modules/farms/fields.py, apps/api/app/utils/farms.py

- [x] 3.1 `app/utils/farms.py`: `CoordinatesError` and the reasons per Decision 5; `parse_base_information`'s 400 → `refuse("polygon_generation_error", ...)` (import from `app.modules.farms.refusals` only if it creates no import cycle; otherwise raise a typed error caught in the router or `parse_farms`, and say so in the DRIFT); `print(e)` → `logger.warning` (Decision 8).
- [x] 3.2 `validations.py`: every `HTTPException` → `refuse(...)` with Decision 3's code and params, Decision 4's message, `from exc` where an exception is caught; Decision 6's `farm_id` parameters and call sites in `parse_farms_validation`, in the current order.
- [x] 3.3 `fields.py`: Decision 7.

## 4. Tests that read `detail` as a string
Files: apps/api/tests/modules/farms/test_production_period.py, apps/api/tests/modules/farms/test_parse_fields.py, apps/api/tests/modules/farms/test_number_format.py, apps/api/tests/modules/farms/test_point_area.py, apps/api/tests/regression/test_acceptance_fields.py

- [x] 4.1 Read `detail["message"]` / `detail["params"]` / `detail["code"]` instead of the string, keeping each test's meaning (same farm, same field, same hint). `grep -rn '\["detail"\]' tests` must show no string use left for `/farms/parse`. In `test_acceptance_fields.py` change only how `detail` is read.

## 5. Verify
Files: (none written)

- [ ] 5.1 From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`. All green, no baseline regenerated.
- [x] 5.2 Run the mutant of 1.2 with `falsify.mjs` and record it red.
