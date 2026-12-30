## Context

Settled with the user (December 2026): 10,000 ha per farm, a point counting by the area
of its circle; 5,000 farms per request; the refusal happens at `/farms/parse`, with a
second barrier on `/analyze` and `/validate`; the same per-farm limits on
`/generate-image`; a PR to `dev`, reaching prod with the next release. This is the first
of three changes in one PR: `limit-farm-size` → `parse-limit-refusal-copy` →
`cap-public-request-bodies`.

Current code:

- `parse_farms_validation` (`app/modules/farms/validations.py:329`) calls
  `validate_unique_ids(body)` (`:360`) and then `ensure_farm_ids(body)` (`:363`), which
  generates random IDs for up to `MAX_RANDOM_ID_BATCH = 10_000` farms (`:32`).
- `parse_base_information` (`app/utils/farms.py:239`) gets a point's area in m² and its
  radius from `get_point_area_and_radius` (`:260`; `app/utils/polygons.py:165-178`,
  which rounds the radius to 2 decimals), and a polygon's geodesic area from
  `GeometryCalculator.calculate_polygon_area` (`:278`). That helper returns −1 for an
  invalid polygon and 0 for an empty one (`app/helpers/GeometryCalculator.py:65-73`).
  The whole block sits in a `try` whose `except Exception` (`:283`) turns any error
  into the `polygon_generation_error` refusal.
- Coded refusals are `refuse(code, message, **params)` (`app/utils/refusals.py:6-11`),
  and the codes are the `ParseRefusalCode` literal (`app/models/farms.py:165-192`).
- `/analyze` (`app/modules/layer_analysis/router.py:42-114`) builds each farm's geometry
  inside the per-map loop (`:73`) and swallows a per-farm failure as `value: None`
  (`:99`).
- `/validate` (`app/modules/polygons_validation/router.py:47`) reports an empty
  polygon (`:87-91`) and a point whose radius is over `MAX_POINT_RADIUS_METERS = 10_000`
  (`:28`, `:92-97`) as inconsistencies, without building them.
- `/generate-image` builds `geom = shape(body.feature["geometry"])` (`:225`) and draws
  it. Only the point radius is bounded (`:187`).

## Goals / Non-Goals

**Goals**
- No single farm or farm list can make one request take most of the replica.
- The real farms are unaffected: the regression, numeric-baseline and EUDR-acceptance
  suites stay green without regenerating anything.

**Non-Goals**
- Web copy (next change), the body cap (third change), edge rate limiting, the overlap
  check's worst case, the Maps key quota.

## Decisions

### D1. One home for the limits

Add to `app/config/constants.py`, beside `FarmDefaults`:

```python
class RequestLimits:
    """Upper bounds on one public request: safety limits far above any real farm."""

    MAX_FARMS_PER_REQUEST = 5_000
    MAX_FARM_AREA_HECTARES = 10_000
    MAX_FARM_VERTICES = 50_000
```

A new `app/utils/farm_limits.py` holds the checks, so parse, analyze, validate and
generate-image apply one rule:

- `geometry_vertices(geometry: BaseGeometry) -> int`: positions summed over every
  exterior and interior ring of every part (`Point` → 1).
- `detail_vertices(details: PolygonDetails) -> int`: the same count read from the
  `parts` of a request farm, without building any geometry.
- `MAX_POINT_RADIUS_METERS` = `get_point_area_and_radius(MAX_FARM_AREA_HECTARES)[1]`
  (5,641.9 m), the radius `/farms/parse` gives a point of exactly 10,000 ha, with the
  same rounding.
- `farm_limit_violation(farm_id, *, area_m2, vertices) -> FarmLimitViolation | None`:
  a pure check returning the code (`area_over_limit` or `too_many_vertices`), an
  English message and the params. The vertex check runs first. The area condition is
  written literally as `area_m2 > RequestLimits.MAX_FARM_AREA_HECTARES * 10_000` and the
  vertex condition as `vertices > RequestLimits.MAX_FARM_VERTICES` (the mutants in
  `tasks.md` look for those strings). An invalid (−1), empty (0) or missing area never
  exceeds the cap, so it is never refused by area.
- `refuse_oversized_farms(farms, *, include_points: bool) -> None`: the second barrier.
  It raises `HTTPException(400)` with a plain-string detail naming the farm and the
  limit. A point is checked by `radius > MAX_POINT_RADIUS_METERS`, without building its
  circle. A polygon is checked by `detail_vertices` first, then by the geodesic area of
  `build_farm_geometry(farm)`. A farm whose geometry can't be built, or whose details
  are `None`, is skipped, so it keeps its per-farm outcome.
- `refuse_oversized_geometry(geometry, label) -> None`: the same for a Shapely
  geometry (`/generate-image`): its vertices, then its geodesic area when it is a
  `Polygon` or a `MultiPolygon`.

### D2. Parse: count first, then each farm

- `parse_farms_validation` refuses `len(body) > RequestLimits.MAX_FARMS_PER_REQUEST`
  with `too_many_farms` (`max`) as its **first** statement, before
  `validate_unique_ids` and `ensure_farm_ids`. The random-ID loop never runs over the
  count, and `too_many_farms_without_id` (10,000) can no longer be reached. It is kept
  as is: it is harmless, and removing it is a contract change outside this scope.
- `parse_base_information` calls `farm_limit_violation` **after** its `try`/`except`
  block, with the point's area in m² or the polygon's area (None when empty), and
  `geometry_vertices(geometry)`. A violation becomes `refuse(code, message,
  farmId=…, maxHa=…|maxVertices=…)`. Raising it inside the `try` would turn it into
  `polygon_generation_error`.
- `ParseRefusalCode` gains `too_many_farms`, `area_over_limit` and `too_many_vertices`.

### D3. Analyze, validate and generate-image

- `AnalyzeBody.farms` becomes
  `list[FarmPolygonDetailData] = Field(max_length=RequestLimits.MAX_FARMS_PER_REQUEST)`.
- `/validate`'s body becomes
  `Annotated[list[FarmToValidate], Body(max_length=RequestLimits.MAX_FARMS_PER_REQUEST)]`
  (or the equivalent `Field`, whichever FastAPI turns into `maxItems` in the
  schema). Over the count, both answer FastAPI's 422, before any work, with
  `maxItems` in the OpenAPI.
- `/analyze` calls `refuse_oversized_farms(body.farms, include_points=True)` after the
  country and layer checks and **before** the per-map loop (`router.py:73`).
- `/validate` calls `refuse_oversized_farms(body, include_points=False)` before its
  loop. Points keep today's handling (the 10 km radius cap reports
  `point_area_over_limit` without building the circle), so no point result changes.
- `/generate-image` calls `refuse_oversized_geometry(geom, "feature")` right after
  `shape(...)` (`router.py:225`), before `MapImageGenerator.generate`.

### Alternatives rejected

- **A `le=` bound on `PointDetails.radius`.** The model is shared by the parse
  response and both request bodies (`app/models/farms.py:141-144`), the bound would
  answer 422 instead of the coded refusal, and it would change `/validate`'s point
  handling.
- **Comparing a point by π·r² on `/analyze`.** Parse rounds the radius up to 2 decimals,
  so a point of exactly 10,000 ha would come back a hair over and be refused by the
  barrier. Comparing radii, with the radius parse would give, keeps the two in step.
- **Refusing over-count at `/analyze` only.** The user would see 6,000 farms load and
  then fail in the next step with an untranslated error.

## API contract

- `POST /farms/parse`: new 400 refusal codes `too_many_farms` (`max`),
  `area_over_limit` (`farmId`, `maxHa`) and `too_many_vertices` (`farmId`,
  `maxVertices`), in the existing `ParseRefusalResponse` shape.
- `POST /layer_analysis/analyze` and `POST /polygons_validation/validate`: `maxItems:
  5000` on the farm list (422 over it), plus a 400 with a string `detail` for an
  oversized farm.
- `POST /layer_analysis/generate-image`: a 400 with a string `detail` for an oversized
  polygon.

## Data shape / cross-stack wiring

No stored data. The web consumes only the new refusal codes, through the generated
`schema.d.ts` (next change).

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `app/config/constants.py` | None known. | — |
| `app/utils/farm_limits.py` (new) | A point area compared by π·r² is refused by the barrier after parse accepted it, because the radius is rounded up. | `app/utils/polygons.py:177-178` |
| `app/models/farms.py` | A new code is a contract change: the web's `satisfies Record` stops type-checking until it has a text. | `apps/web/src/utils/parseRefusalMessage.ts:35`, PR #304 |
| `app/modules/farms/validations.py` | A count check placed after `ensure_farm_ids` lets the random-ID loop run over the count first. | `validations.py:360-363`, `:32` |
| `app/utils/farms.py` | A refusal raised inside the `try` becomes `polygon_generation_error`. | `utils/farms.py:283-289` |
| `app/modules/layer_analysis/models.py` | None known; `AnalyzeBody` is used only by `/analyze`. | `layer_analysis/router.py:43` |
| `app/modules/layer_analysis/router.py` | A barrier that raises on a farm it can't build turns a swallowed per-farm `null` into a failed request. | `router.py:96-99`, CLAUDE.md invariant "Per-farm failures are swallowed" |
| `app/modules/polygons_validation/router.py` | Applying the barrier to points turns today's `point_area_over_limit` inconsistency into a 400. | `router.py:92-97`, `tests/modules/test_polygons_validation.py:995` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs. | CLAUDE.md "Changing a contract" |

## Signal tracing

The three refusal codes are signals:

- **Emitter**: `POST /farms/parse` (`app/modules/farms/validations.py`,
  `app/utils/farms.py`), as `detail.code`.
- **Consumer**: the web's `parseRefusalMessage` (`apps/web/src/utils/parseRefusalMessage.ts`),
  which shows the translated text (change `parse-limit-refusal-copy`).
- **State change**: the upload fails and the flow does not move forward; nothing is
  stored.
- **External record**: the usage event of the upload is recorded as `invalid_input`
  by the existing middleware (`app/modules/usage/tracking.py:68-73`), without farm data.

## Risks / Trade-offs

- **A real estate over 10,000 ha** is refused. That is about 185 times the largest
  acceptance farm. If a real case appears, the limit is one constant.
- **The 400 on `/analyze` and `/validate`** fails the whole request for one oversized
  farm. That is deliberate: only a caller that skipped `/farms/parse` can send one.

## Migration

None.
