## Why

The UX audit of 2026-11-29 (MB-29) found that a point uploaded without a surface (F05 of the
regression file) shows "1 ha" in the stage 1 results with no sign that the API made the number up.
When the area is empty, the API puts in `FarmDefaults.DEFAULT_POINT_AREA_HECTARES` (1 ha,
`app/modules/farms/validations.py:215-216`), and nothing in the response says so. The web can't tell
a defaulted 1 ha from a measured one. The user chose a contract field over a web-side guess.

## What Changes

- `PointSummary` (`app/models/farms.py`) gains `areaEstimated: bool`. It is `true` when the uploaded
  row had no area (empty, `null` or 0) and the default was used, and `false` otherwise. It is
  required in the OpenAPI (`json_schema_serialization_defaults_required`), declared with a default
  of `false`, as the repository declares its other always-sent fields.
- `PreProcessedFarmData` carries the same flag from `validate_farms` to `parse_base_information`. The
  check that decides it (`is_area_missing`) is the one `validate_area` uses for the default, so the
  two can't disagree.
- `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` are regenerated with `pnpm contracts`, in
  this same change.
- The web's display of the flag ("1 ha (estimado)") and the web fixtures the new required field breaks
  are `ux2-15b-point-area-estimated-web`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-geometry`: a new requirement, so a point's summary says whether its area was estimated.

## Non-goals

- Changing the 1 ha default or how a point's circle is drawn from it.
- An estimated flag on polygons: their area is always measured.
- The deforestation math, the numeric baseline and the regression fixtures' results: the circle and
  its area are unchanged. Only `test_parse_response_keeps_the_full_farm_shape` learns the new key.
- Showing the flag in exports or in the PDF report.

## Impact

- **API:** `app/models/farms.py`, `app/modules/farms/validations.py`, `app/utils/farms.py`, a new
  `tests/modules/farms/test_point_area.py`, and `tests/regression/test_regression.py` (one expected
  dict).
- **Generated contract:** `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`.
- **Web:** `tsc` reports the test fixtures that build a point without the new field. They are fixed in
  `ux2-15b`, so only the batch's final tree has to compile.
- No dependency, environment or numeric change.
