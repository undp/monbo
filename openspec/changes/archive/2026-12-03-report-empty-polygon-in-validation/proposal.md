## Why

An Excel row whose WKT is `POLYGON (EMPTY)` (or `POLYGON EMPTY`, `MULTIPOLYGON EMPTY`) parses:
`/farms/parse` returns that farm as a polygon with `details: null` (`apps/api/app/utils/farms.py:226-236`).
The web sends it as is to `POST /polygons_validation/validate`, where `build_farm_geometry` sees
`type: "polygon"` with no polygon details, takes it for a type/details mismatch and the router
answers 400 for the whole batch (`apps/api/app/utils/farms.py:50-55`,
`apps/api/app/modules/polygons_validation/router.py:94-95`). One empty row blocks the validation of
every farm, while the spec says a polygon with no vertices is reported as `empty_polygon` and
never fails the request. Finding 8 of the review of the integration PR #226.

## What Changes

- The validation reports a polygon farm with `details: null` as an `empty_polygon` inconsistency of
  that farm (`NOT_VALID`, left out of the other checks), and validates the rest of the batch. The
  web already shows `empty_polygon` as a geometry error and excludes it from the analysis.
- A point with `details: null`, or details of the other type, is still a malformed request (400).

## Non-goals

- Rejecting empty geometries at parse time (the farm stays in the list, with its error, like any
  other geometry error).
- Any web change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `polygon-validation`: "A farm's geometry never fails the validation" names the `details: null`
  case as `empty_polygon`.

## Impact

- `apps/api/app/modules/polygons_validation/router.py` and
  `apps/api/tests/modules/test_polygons_validation.py`. No contract change (`FarmToValidate` already
  accepts `details: null`, `apps/api/app/models/farms.py:126-129`; `EmptyPolygonInconsistency`
  exists, `apps/api/app/modules/polygons_validation/models.py:48-51`).
