## Why

The API paints every layer's pixels red, whatever its category: the tiles
(`apps/api/app/modules/layer_analysis/helpers.py:64-67`) and the report images
(`apps/api/app/utils/image_generation/constants.py:61`). For a category that marks what is
allowed (`required`, such as the agricultural frontier), lying on the pixels is the good case, so a
farm fully inside the frontier is shown drowned in red next to a green "inside" label.

## What Changes

- Layers of an enabled `required` category are painted **green**, in the map's tiles and in the
  report's images. Every other layer stays red.
- The map legend's swatch takes the same color.
- The report's map caption names the color it shows ("en verde" / "in green").
- The tile URL of a `required` layer carries its polarity, so a browser that cached red tiles (one
  day) asks for the green ones.

## Non-goals

- The percentages and their wording: `show-share-inside-allowed-layers`.
- Painting the pixels *outside* the allowed area, or using the category's own color.
- The result colors (ok, flagged, no data), the farm outline and the admin's pixel grid.
- The masking and the ratio: `render_loss_mask` and `get_loss_area_fraction` don't change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `deforestation-analysis`: the color of tiles and images follows the layer's category.
- `report-generation`: the map page's caption names the color of the layer.
- `territorial-analysis`: tiles and legend swatch of a `required` layer are green.

## Impact

- API: `modules/layers/store.py`, `modules/layer_analysis/{helpers,router}.py`,
  `utils/image_generation/{constants,MapImageGenerator,RasterManipulationHelper}.py`. No contract
  change: no model, route or declared parameter changes.
- Web: `LayerTilesOverlay.tsx`, `MapView.tsx`, `config/theme.ts`, `utils/report/sections.tsx` and
  `reportGeneration.json` in both languages.
