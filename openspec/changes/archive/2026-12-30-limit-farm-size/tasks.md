Run API commands from `apps/api` and the contract from the repo root. Keep the numeric
baseline, regression and EUDR acceptance green: the limits are far above the real
farms, so regenerating any baseline is a bug. `apps/web` stops type-checking after this
change until `parse-limit-refusal-copy` adds the texts; that is expected (same PR).

Groups 1–3 are disjoint from each other; group 4 writes only generated files; group 5
writes only tests.

## 1. The limits

Files: apps/api/app/config/constants.py, apps/api/app/utils/farm_limits.py

- [x] 1.1 Add `RequestLimits` (`MAX_FARMS_PER_REQUEST = 5_000`,
  `MAX_FARM_AREA_HECTARES = 10_000`, `MAX_FARM_VERTICES = 50_000`) beside
  `FarmDefaults` (design D1).
- [x] 1.2 Create `app/utils/farm_limits.py` with `geometry_vertices`, `detail_vertices`,
  `MAX_POINT_RADIUS_METERS`, `farm_limit_violation`, `refuse_oversized_farms` and
  `refuse_oversized_geometry`, exactly as design D1 says, including the literal
  conditions `area_m2 > RequestLimits.MAX_FARM_AREA_HECTARES * 10_000` and
  `vertices > RequestLimits.MAX_FARM_VERTICES`.

## 2. Parse refusals

Files: apps/api/app/models/farms.py, apps/api/app/modules/farms/validations.py, apps/api/app/utils/farms.py

- [x] 2.1 Add `too_many_farms`, `area_over_limit` and `too_many_vertices` to
  `ParseRefusalCode`.
- [x] 2.2 Make `if len(body) > RequestLimits.MAX_FARMS_PER_REQUEST:` →
  `refuse("too_many_farms", …, max=…)` the first statement of
  `parse_farms_validation`, before `validate_unique_ids` (design D2). Update its
  docstring's list of refusals.
- [x] 2.3 In `parse_base_information`, after the `try`/`except` block, call
  `farm_limit_violation` with the point's area (m²) or the polygon's area (None when
  empty) and `geometry_vertices(geometry)`, and raise `refuse(...)` with `farmId` and
  `maxHa` or `maxVertices` (design D2).

## 3. Second barrier and generate-image

Files: apps/api/app/modules/layer_analysis/models.py, apps/api/app/modules/layer_analysis/router.py, apps/api/app/modules/polygons_validation/router.py

- [x] 3.1 `AnalyzeBody.farms`: `Field(max_length=RequestLimits.MAX_FARMS_PER_REQUEST)`.
- [x] 3.2 `/validate` body: `max_length=RequestLimits.MAX_FARMS_PER_REQUEST` through
  `Annotated[..., Body(...)]` or `Field`, whichever FastAPI turns into `maxItems` in
  the schema (design D3).
- [x] 3.3 `/analyze`: add `refuse_oversized_farms(body.farms, include_points=True)`
  after the layer checks and before `for map_data in requested_maps:`.
- [x] 3.4 `/validate`: add `refuse_oversized_farms(body, include_points=False)` before
  its loop.
- [x] 3.5 `/generate-image`: add `refuse_oversized_geometry(geom, "feature")` right
  after `geom = shape(...)`, before `MapImageGenerator.generate`.

## 4. Contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 Run `pnpm contracts` from the repo root and keep both files in this change's
  commit.

## 5. Tests

Files: apps/api/tests/utils/test_farm_limits.py, apps/api/tests/modules/farms/test_parse_limits.py, apps/api/tests/modules/layer_analysis/test_router.py, apps/api/tests/modules/test_polygons_validation.py

Fix tripwires must be observed red against the pre-change tree (the route accepts the
request) before the fix. Regression guards are falsified with the named mutant on the
post-change tree. Every mutant runs through
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t>`.

- [x] 5.1 `tests/utils/test_farm_limits.py` (unit):
  - `geometry_vertices` counts a polygon with one hole and a two-part MultiPolygon,
    and `detail_vertices` gives the same count for the same farm's `parts`.
  - `farm_limit_violation`: an area just over 10,000 ha → `area_over_limit`, exactly
    10,000 ha → None, −1 and 0 → None, 50,001 vertices → `too_many_vertices`, 50,000 →
    None.
  - `MAX_POINT_RADIUS_METERS == get_point_area_and_radius(10_000)[1]`.
  - **Fix tripwire (area)**. Mutant: `--file app/utils/farm_limits.py --find
    "area_m2 > RequestLimits.MAX_FARM_AREA_HECTARES * 10_000" --replace
    "area_m2 > RequestLimits.MAX_FARM_AREA_HECTARES * 100_000"`.
  - **Fix tripwire (vertices)**. Mutant: `--file app/utils/farm_limits.py --find
    "vertices > RequestLimits.MAX_FARM_VERTICES" --replace
    "vertices > RequestLimits.MAX_FARM_VERTICES * 2"`.
- [x] 5.2 `tests/modules/farms/test_parse_limits.py` (through `POST /farms/parse`,
  reusing the `farm()` / `refusal()` helper style of `test_parse_refusals.py`):
  - **Fix tripwire**: 5,001 farms → 400 `too_many_farms` with `max` 5000, and 5,000
    farms are accepted. Mutant: `--file app/modules/farms/validations.py --find
    "len(body) > RequestLimits.MAX_FARMS_PER_REQUEST" --replace
    "len(body) > RequestLimits.MAX_FARMS_PER_REQUEST + 1"`.
  - **Fix tripwire**: a valid 20,000 ha polygon → `area_over_limit` with `farmId` and
    `maxHa` 10000.
  - **Fix tripwire**: a point declaring 10,001 ha → `area_over_limit`; a point
    declaring 10,000 ha is accepted.
  - **Fix tripwire**: a polygon with 50,001 vertices → `too_many_vertices` with
    `farmId` and `maxVertices` 50000.
  - Regression guard: a self-crossing polygon far over 10,000 ha is not refused and
    comes back with area −1.
  - Regression guard: every farm of `regression_farms.xlsx`, parsed as the regression
    pipeline does, is accepted unchanged.
- [x] 5.3 `tests/modules/layer_analysis/test_router.py`:
  - **Fix tripwire**: 5,001 farms → 422 on `/analyze`. Mutant: `--file
    app/modules/layer_analysis/models.py --find
    "max_length=RequestLimits.MAX_FARMS_PER_REQUEST" --replace
    "max_length=RequestLimits.MAX_FARMS_PER_REQUEST + 1"`.
  - **Fix tripwire**: a valid 50,000 ha polygon sent straight to `/analyze` → 400, and
    a point with a radius of 6,000 m → 400, with the raster never opened (patch
    `rasterio_open` and assert it was not called). Mutant: `--file
    app/modules/layer_analysis/router.py --find
    "refuse_oversized_farms(body.farms, include_points=True)" --replace "None"`.
  - Regression guard: a point of exactly 10,000 ha as parse returns it (radius
    5,641.9) is analysed, not refused.
  - Regression guard: a farm whose geometry can't be built still gets `value: null`
    and the request succeeds.
  - **Fix tripwire**: `/generate-image` with a 50,000 ha polygon → 400. Mutant:
    `--file app/modules/layer_analysis/router.py --find
    "refuse_oversized_geometry(geom, \"feature\")" --replace "None"`.
- [x] 5.4 `tests/modules/test_polygons_validation.py`:
  - **Fix tripwire**: 5,001 farms → 422. Mutant: `--file
    app/modules/polygons_validation/router.py --find
    "max_length=RequestLimits.MAX_FARMS_PER_REQUEST" --replace
    "max_length=RequestLimits.MAX_FARMS_PER_REQUEST + 1"`.
  - **Fix tripwire**: a valid 50,000 ha polygon → 400. Mutant: `--file
    app/modules/polygons_validation/router.py --find
    "refuse_oversized_farms(body, include_points=False)" --replace "None"`.
  - Regression guard: a point with a 20 km radius is still reported as
    `point_area_over_limit` (status 200), not refused. Mutant: `--find
    "include_points=False" --replace "include_points=True"` in the same file.
- [x] 5.5 Run `uv run pytest` and confirm `tests/test_numeric_baseline.py`,
  `tests/regression/` and `tests/regression/test_acceptance.py` are green and
  unchanged.

## 6. Checks

- [x] 6.1 From `apps/api`: `uv run ruff check .`, `uv run black --check .`,
  `uv run mypy app`, `uv run python -m app.openapi --check`.
