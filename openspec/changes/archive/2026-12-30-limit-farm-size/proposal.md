## Why

The public API runs as a single replica of 1 CPU and 2 GiB
(`infra/terraform/apps/api.tf:74-75`, `infra/terraform/apps/variables.tf:43`), and its
farm routes put no upper bound on how much work one request asks for:

- `POST /farms/parse` takes any number of farms (`app/modules/farms/validations.py:360`
  starts validating with no count check) of any size.
- `POST /layer_analysis/analyze` takes `farms: list[FarmPolygonDetailData]` with no
  length bound (`app/modules/layer_analysis/models.py:12`), and a point's `radius` is an
  unbounded float (`app/models/polygons.py:29-31`).
- `POST /polygons_validation/validate` takes `body: list[FarmToValidate]` with no
  length bound (`app/modules/polygons_validation/router.py:54`).
- `POST /layer_analysis/generate-image` bounds a point's radius
  (`app/modules/layer_analysis/router.py:187`), but not a polygon's area or vertices.

The cost of the analysis grows with a farm's area: measured locally on the 30 m GFW
raster, a 4,000,000 ha square farm takes about 700 MB and 5 s, while the real farms of
the EUDR acceptance and regression suites are at most 54 ha. One oversized request can
take most of the replica's memory, and the app is down for everyone while it runs.

## What Changes

- `POST /farms/parse` refuses, with coded refusals the web translates:
  - more than **5,000** farms in one request: `too_many_farms` (`max`);
  - a farm whose area is over **10,000 ha**: `area_over_limit` (`farmId`, `maxHa`).
    A polygon counts by its geodesic area and a point by the area it declares (the
    area of its circle);
  - a farm with more than **50,000** vertices, summed over every ring and part:
    `too_many_vertices` (`farmId`, `maxVertices`).
- `POST /layer_analysis/analyze` and `POST /polygons_validation/validate` refuse
  more than 5,000 farms with 422 (the schema's `maxItems`). They also refuse with 400
  a farm over the area or vertex limit, as a second barrier for a caller that skips
  `/farms/parse`. On `/validate`, points keep today's handling: a radius over 10 km is
  already reported as an inconsistency without building the circle.
- `POST /layer_analysis/generate-image` refuses with 400 a polygon over the area or
  vertex limit.
- Contract: three new `ParseRefusalCode` values and the `maxItems` bound, with
  `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` regenerated together.

## Non-goals

- The web copy for the new refusals: the next change, `parse-limit-refusal-copy`.
- The request body-size cap: the change after it, `cap-public-request-bodies`.
- Rate limiting or a WAF at the edge. These limits bound one request, not many.
- The overlap check's worst case (thousands of farms stacked on one spot) and the
  Google Maps key quota: noted, separate decisions.
- Any change to the ratio, the thresholds or the numeric baseline. The limits sit far
  above the real farms; regenerating a baseline to pass would be a bug.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-geometry`: `/farms/parse` refuses a request over the farm count and a farm over
  the area or vertex limit.
- `deforestation-analysis`: `/analyze` bounds the farm count and refuses an oversized
  farm; `/generate-image` refuses an oversized polygon.
- `polygon-validation`: `/validate` bounds the farm count and refuses an oversized
  polygon.

## Impact

- API: `app/config/constants.py`, a new `app/utils/farm_limits.py`,
  `app/models/farms.py`, `app/modules/farms/validations.py`, `app/utils/farms.py`,
  `app/modules/layer_analysis/models.py`, `app/modules/layer_analysis/router.py`,
  `app/modules/polygons_validation/router.py`, and their tests.
- Contract: `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`. The web's
  `PARSE_REFUSAL_CODES` (`apps/web/src/utils/parseRefusalMessage.ts:35`) stops
  type-checking until `parse-limit-refusal-copy` adds the three texts; both land in
  the same PR.
