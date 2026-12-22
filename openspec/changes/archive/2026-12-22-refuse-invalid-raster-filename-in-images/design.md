## Context

`serve_tile` (`apps/api/app/modules/layer_analysis/router.py:116-162`) resolves the layer with
`get_map_by_id`, then calls `get_map_raster_path(map)` and catches only `FileNotFoundError`
(`router.py:131-135`). `generate_image` (`router.py:178-206`) does the same
(`router.py:203-206`). `get_map_raster_path` (`apps/api/app/utils/maps.py:23-30`) treats a falsy
name as "no raster" and passes any other value to `LayerStore.raster_path`
(`apps/api/app/modules/layers/store.py:196-199`), whose `is_safe_filename`
(`store.py:123-125`) calls `Path(name)`: with `5`, a list or `True` that raises `TypeError`,
which becomes a 500.

The type rule already exists: `invalid_index_fields` (`apps/api/app/modules/layers/categories.py:349-374`)
lists `raster_filename` when it is neither `None` nor a string. The analysis route already uses it
to refuse an invalid `version` with 400 naming the layer and the field (`router.py:62-69`), and the
admin does the same through `refuse_invalid_fields` (`apps/api/app/modules/admin/helpers.py:91-101`).

## Goals / Non-Goals

**Goals:** no 500 on the tile and image routes for a layer whose `raster_filename` has an invalid
type; a 400 whose detail names the layer and `raster_filename`.

**Non-Goals:** the analysis route (stays 200 with `value: null`, user decision); the listings;
the admin.

## Decisions

1. **Check in the router, with `invalid_index_fields`.** Add one private helper in `router.py`:

   ```python
   def _refuse_invalid_raster_filename(map_data: dict, country: str | None) -> None:
       """400 when the layer's raster file name isn't text (a hand edit of the index):
       building its path would answer 500."""
       if "raster_filename" in invalid_index_fields(map_data):
           raise HTTPException(
               status_code=400,
               detail=f"Layer {map_data['id']} of {country or 'the request'} can't be "
               "drawn: its index field 'raster_filename' is invalid",
           )
   ```

   `serve_tile` calls `_refuse_invalid_raster_filename(map, country)` right after its
   "Map not found" check; `generate_image` calls
   `_refuse_invalid_raster_filename(map_data, body.country)` right after its "Map not found"
   check, before the version 409. The message mirrors the analysis' `version` refusal
   (`router.py:66-69`), so the three refusals read alike.

   *Rejected:* making `get_map_raster_path` raise `FileNotFoundError` for a non-string name. It is
   one line and covers every caller, but the routes would then answer 404 "Map raster not found",
   which hides that the index is wrong; the user chose a 4xx that names the field, like #184.
   *Rejected:* catching `TypeError` around `get_map_raster_path`. It would also swallow unrelated
   programming errors.

2. **Status 400**, as #184's refusals (`helpers.py:97-98`, `router.py:66-67`): the request names a layer
   whose stored entry can't be served; the operations team fixes the index.

## Risks / Trade-offs

- [A future route that reads `raster_filename` forgets the check] → the helper sits next to the
  two routes that draw rasters, and the spec requirement names both.
- [`analyze` still answers `value: null` for such a layer] → intended per-map failure (CLAUDE.md,
  "Per-farm and per-map failures are swallowed on purpose"); the layer is hidden from `GET /maps`,
  so the web never requests it.

## Hazards (per touched file)

- `apps/api/app/modules/layer_analysis/router.py` — `serve_tile` runs its lookup in the
  threadpool and wraps `get_tile` in a broad `except Exception` that answers 404 "Tile not found"
  (`router.py:137-162`); the new check must stay **outside** that `try`, or a 400 would turn into
  a 404. Evidence: `router.py:137`, `router.py:160-162`. The analysis' per-map `try` swallows
  errors on purpose (`router.py:75-102`): don't touch it.
- `apps/api/tests/modules/layer_analysis/test_router.py` — the module-level `client = TestClient(app)`
  re-raises server exceptions, so a pre-change 500 shows up as a raised `TypeError`, not a 500
  response; that still counts as red. The invalid-index helpers `_write_country_loss_layer` and
  the `country_root` fixture (`test_router.py:810-830`, `apps/api/tests/conftest.py:107`) write
  a real per-country store; reuse them. History: #176 and #187 added the section
  "Invalid index entries" (`test_router.py:807`).

## Data shape / API contract

- Route: `GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png` and
  `POST /layer_analysis/generate-image`. New response: `400 {"detail": "Layer <id> of <country>
  can't be drawn: its index field 'raster_filename' is invalid"}`. No model change, so no
  `openapi.json` / `schema.d.ts` change.
- Cross-stack wiring: N/A — the web never requests a hidden layer, and it already treats a
  failed tile or image as missing.

## Signal tracing

N/A — the change introduces no signal between stages; it adds an HTTP status the web doesn't act on.
