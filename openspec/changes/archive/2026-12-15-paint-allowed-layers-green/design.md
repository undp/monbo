## Context

`get_map_by_id` returns each layer tagged with its category's state (`category_issue`,
`category_enabled`, `apps/api/app/modules/layers/store.py:981-982`), but not its polarity. The web
knows the polarity through `useLayerReading` (`apps/web/src/hooks/useLayerRules.ts`), and paints its
legend swatch with `result.layerTile` (`MapView.tsx:289`, `config/theme.ts:71`).

## Goals / Non-Goals

**Goals:** one meaning per color, on the map and in the report; legend and pixels always agree.
**Non-Goals:** see proposal.md.

## Decisions

**D1. The API decides the color from the stored category.** `_with_categories` adds
`category_polarity`: the polarity when the category resolves **and is enabled**, else `None`. That is
the condition under which `GET /categories` lists it, so the API paints green exactly when the web
reads the layer as `required`. Read it with `.get`: the tests build layer dicts by hand.
*Rejected:* a `polarity` or `color` request parameter. It changes the contract, and a public caller
could produce a report image whose color contradicts the category.

**D2. Colors.** `MapColors.ALLOWED = (0, 200, 83, 180)`, the same opacity as `DEFORESTATION`. Tiles
are opaque (the web sets the opacity): `(0, 200, 83, 255)`, next to today's `(255, 0, 0, 255)`. The
web's swatch is `layerTileAllowed: "#00c853"`. A brighter green than vegetation: the pixels must be
told apart from forest in the satellite image. *Rejected:* the theme's ok green `#2E7D32`, which
disappears over forest.

**D3. Signatures.** `get_tile(tif_path, z, x, y, color=<red>)`;
`MapImageGenerator.generate(..., layer_color=MapColors.DEFORESTATION)`, passed to
`generate_deforestation_image_from_bounds(..., color=...)`. One helper in the router picks by
polarity. Defaults keep today's red.

**D4. Cached tiles.** Tiles are cached for a day (`router.py`, `Cache-Control: max-age=86400`), so
after the deploy a browser would show old red tiles beside a green swatch. `LayerTilesOverlay` adds
`&p=required` for those layers only, a cache key the API ignores, as it ignores `v`. URLs of other
layers don't change.

**D5. Caption.** `mapPage.legend` becomes `mapPage.legend.avoid` and `mapPage.legend.required`. A
layer without a category uses `avoid` (red), as the API paints it.

**Data shape / API contract:** N/A, no model or declared parameter changes; `openapi.json` must not
change.

**Signal tracing** (`category_polarity`): Emitter `LayersRoot._with_categories`. Consumer the tile
and image routes. State change: the pixel color. External record: the map, the legend and the PDF
caption.

## Hazards

- `layers/store.py`: tags must never reach the index on disk (`tests/modules/layers/test_categories.py:326`
  checks the other two). Extend that check.
- `layer_analysis/router.py`, `helpers.py`: tests use layer dicts without the new tag
  (`test_router.py:46`), hence `.get`. `test_helpers.py:277` pins red.
- `constants.py`, `MapImageGenerator.py`, `RasterManipulationHelper.py`: the farm is drawn above the
  layer (`report-generation`, "The farm is drawn above the deforestation"); the order must not change.
- `LayerTilesOverlay.tsx`: Google disables its API on a rejected key (8450d4b7); keep the guards.
  Adding the polarity to the effect's dependencies must not reload tiles when only the opacity moves.
- `MapView.tsx`, `theme.ts`: `theme.test.tsx:145` pins the `result` palette.
- `sections.tsx`: the report runs in a Web Worker and has no theme context; only i18n is used here.
- Locales: `locales.test.ts` fails on a key present in one language.

## Risks / Trade-offs

- [Red/green confusion for color-blind readers] → the caption, the category name and the result
  label say it in words.
- [Two definitions of the green, API and web] → same situation as today's red; both are pinned by
  tests to the same value.
