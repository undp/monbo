## 1. Regression tests (fix tripwires first)

Files: apps/api/tests/modules/layer_analysis/test_router.py

- [x] 1.1 In the "Invalid index entries" section of `test_router.py`, add
  `test_tiles_refuse_a_layer_whose_raster_filename_is_invalid`, parametrized over
  `raster_filename` in `5`, `["loss.tif"]` and `True`: write CO's layer 0 with
  `_write_country_loss_layer(country_root, raster_filename=<value>)`, patch
  `app.modules.layer_analysis.router.get_tile`, request
  `/layer_analysis/tiles/CO/0/dynamic/12/1/1.png`, and assert status 400, a detail containing
  `"Layer 0"` and `"'raster_filename'"`, and `get_tile` not called.
  **Fix tripwire.** Observe it red on the pre-change tree (it raises `TypeError` through the
  `TestClient`). Minimal mutant on the post-change tree:
  `--file apps/api/app/modules/layer_analysis/router.py --find "_refuse_invalid_raster_filename(map, country)" --replace "None"`.
- [x] 1.2 Add `test_generate_image_refuses_a_layer_whose_raster_filename_is_invalid`, same
  parametrization: patch `app.modules.layer_analysis.router.MapImageGenerator.generate`, post to
  `IMAGE_URL` with `{"mapId": 0, "country": "CO", "feature": GENERATE_IMAGE_FEATURE}`, and assert
  status 400, a detail containing `"Layer 0"` and `"'raster_filename'"`, and `generate` not called.
  **Fix tripwire.** Observe it red pre-change. Minimal mutant:
  `--file apps/api/app/modules/layer_analysis/router.py --find "_refuse_invalid_raster_filename(map_data, body.country)" --replace "None"`.
- [x] 1.3 Add `test_tiles_of_a_layer_without_raster_filename_are_not_found`: CO's layer 0 with
  `raster_filename=None`, request the same tile, assert 404 and
  `{"detail": "Map raster not found"}`.
  **Regression guard** (green pre-change). Minimal mutant:
  `--file apps/api/app/modules/layer_analysis/router.py --find "if \"raster_filename\" in invalid_index_fields(map_data):" --replace "if not isinstance(map_data.get(\"raster_filename\"), str):"`.

## 2. Refuse the invalid raster file name

Files: apps/api/app/modules/layer_analysis/router.py

- [x] 2.1 Add `_refuse_invalid_raster_filename(map_data, country)` to `router.py` as written in
  `design.md`, Decision 1 (uses the already-imported `invalid_index_fields`).
- [x] 2.2 Call `_refuse_invalid_raster_filename(map, country)` in `serve_tile` right after the
  "Map not found" check, outside the `try` that wraps `get_tile`.
- [x] 2.3 Call `_refuse_invalid_raster_filename(map_data, body.country)` in `generate_image` right
  after the "Map not found" check, before the version 409.
- [x] 2.4 From `apps/api`: `uv run pytest tests/modules/layer_analysis/test_router.py`, then
  `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` and
  `uv run python -m app.openapi --check` all pass; the three tests of group 1 pass, and the
  two fix tripwires and the guard are falsified by their mutants with `falsify.mjs`.

Groups 1 and 2 are disjoint (tests vs. router).
