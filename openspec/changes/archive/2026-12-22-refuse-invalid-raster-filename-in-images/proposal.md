## Why

A layer whose index entry has a `raster_filename` that is not text (for example `5`, left by a
hand edit of `index.json`) makes `GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png`
and `POST /layer_analysis/generate-image` answer 500: both build the raster path from that value
and `Path(5)` raises `TypeError`, which neither route catches. #184 turned the other invalid index
entries into 4xx answers; this case stayed out of its scope (reviewer reservation on #187,
issue #189).

## What Changes

- The tile route and the image route answer 400, naming the layer and the field
  `raster_filename`, when the requested layer's `raster_filename` has an invalid type, the same
  shape as the analysis' refusal of an invalid `version` (#184).
- A layer without a raster (`raster_filename` missing, `null` or empty) keeps answering 404
  "Map raster not found".
- `POST /layer_analysis/analyze` is unchanged: on such a layer it keeps answering 200 with
  `value: null` for every farm, the intended per-map failure (decided by the user, 2026-12-22).

## Capabilities

### New Capabilities

### Modified Capabilities
- `layer-storage`: adds the requirement that tiles and images refuse a layer whose raster file
  name is invalid, with 400 naming the field.

## Impact

- `apps/api/app/modules/layer_analysis/router.py` (`serve_tile`, `generate_image`).
- `apps/api/tests/modules/layer_analysis/test_router.py`.
- No contract change: the routes already answer 400 for other invalid input; `openapi.json` and
  `schema.d.ts` don't change (the tile and image routes return images, not models).

## Non-goals

- Changing `POST /layer_analysis/analyze` for this case.
- Hiding the layer or changing the listings: MB-3 already keeps it out of `GET /maps`.
- Other invalid fields on these routes (`version` is only read by the image route's 409 check,
  which compares values and doesn't fail on a wrong type).
