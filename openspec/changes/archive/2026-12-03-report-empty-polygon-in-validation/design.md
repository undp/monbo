## Context

- `/farms/parse` builds a polygon summary with `details = None` and `area = None` when the parsed
  geometry is empty (`apps/api/app/utils/farms.py:226-236`); `wkt.loads("POLYGON (EMPTY)")` gives
  `POLYGON EMPTY` and passes `parse_farm_coordinates_string` (checked in this run with
  `uv run python`).
- The web sends `details: farm.polygon.details` unchanged (`apps/web/src/api/polygonValidation.ts:15-16`).
- `build_farm_geometry` raises `FarmDetailsMismatchError` unless `type`/`details` pair up
  (`apps/api/app/utils/farms.py:50-55`), and the validation router turns that into a 400 for the
  request (`apps/api/app/modules/polygons_validation/router.py:94-95`).
- The `empty_polygon` check already exists, but only for a built geometry that is empty
  (`apps/api/app/modules/polygons_validation/helpers.py:172-179`, reached from
  `get_geometry_inconsistencies`); the router has a list for farms reported on their own and kept
  out of the other checks (`unbuildable_inconsistencies`, router.py:81-113).
- The web already handles an `empty_polygon` farm with `details: null` (the modal test
  `apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.test.tsx:27,39`) and
  excludes geometry errors from the analysis (`apps/web/src/utils/analysisExclusions.ts:32`).

## Goals / Non-Goals

**Goals:** a polygon with `details: null` is one farm's `empty_polygon`, not a 400 for the batch.

**Non-Goals:** parse-time rejection, web changes, changing `build_farm_geometry` for other callers.

## Decisions

1. **Handle it in the validation router, before `build_farm_geometry`:** when
   `farm.type == "polygon" and farm.details is None`, append
   `{"type": "empty_polygon", "farmIds": [farm.id], "data": None}` to the farms reported on their
   own and `continue`. It then is `NOT_VALID` through the same path as the unbuildable farms
   (router.py:139-146) and never reaches the overlap, geometry, point-area or country checks.
   - Rejected: make `build_farm_geometry` return an empty `Polygon()` for that case. It is shared
     with the layer analysis, which would then receive an empty geometry (area 0 → a division in
     the ratio) instead of a clear error. The analysis never gets this farm anyway, because the web
     excludes it, but the shared helper stays strict.
2. `type == "point"` with `details: None` keeps raising the mismatch (400): a point always has a
   center, so a missing one is a malformed request.

## API contract / data shape / cross-stack wiring

No contract change: request and response models already allow this case. `openapi.json` and
`schema.d.ts` stay as they are.

## Hazards (Step 2b)

- `apps/api/app/modules/polygons_validation/router.py`: the `test_type_and_details_mismatch_is_a_bad_request`
  guard (`tests/modules/test_polygons_validation.py:628-632`) must stay green; the response model
  validation (`PolygonInconsistenciesResponse.model_validate`) requires `data: None` for
  `empty_polygon` (models.py:48-51). Usage events count `invalidFarms` from the statuses
  (router.py:148-152): the empty farm counts as invalid, which is correct.
- `apps/api/tests/modules/test_polygons_validation.py`: none known.

## Risks / Trade-offs

- [A client that relied on the 400 for `details: null`] → none known: the only client is the web,
  which already renders `empty_polygon`.

## Signal tracing

N/A: `empty_polygon` already exists with its consumers (web geometry error, analysis exclusion).
