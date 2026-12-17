FT = fix tripwire (observe it red before the fix). RG = regression guard (falsify it on the final
tree). Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`.
Groups 1 and 2 are disjoint.

## 1. API: the color follows the category

Files: apps/api/app/modules/layers/store.py, apps/api/app/modules/layer_analysis/helpers.py, apps/api/app/modules/layer_analysis/router.py, apps/api/app/utils/image_generation/constants.py, apps/api/app/utils/image_generation/MapImageGenerator.py, apps/api/app/utils/image_generation/RasterManipulationHelper.py, apps/api/tests/modules/layers/test_categories.py, apps/api/tests/modules/layer_analysis/test_helpers.py, apps/api/tests/modules/layer_analysis/test_router.py, apps/api/tests/utils/test_map_image_generator.py

- [x] 1.1 FT in `test_categories.py`: a layer of an enabled `required` category has `category_polarity == "required"`, one of `deforestation` `"avoid"`; with the category disabled or unresolved it is `None`; the tag is never written to the index on disk.
- [x] 1.2 Add the tag in `_with_categories` (D1) and document it in its docstring. 1.1 green. Mutant: drop the `enabled` condition → red.
- [x] 1.3 FT in `test_helpers.py` and `test_map_image_generator.py`: with the allowed color, a tile's layer pixels are `(0, 200, 83, 255)` and the report image's are green over the background with the farm's yellow outline on top. RG: without a color both stay red.
- [x] 1.4 FT in `test_router.py`: the tile and `generate-image` routes are green for a `required` layer, and red for an `avoid` one, for a disabled `required` category and for a layer dict without the tag.
- [x] 1.5 Implement D2 and D3. 1.3 and 1.4 green. Mutant: `--find '== "required"' --replace '== "avoid"'` in the router → red.
- [x] 1.6 `uv run pytest`, `ruff check .`, `black --check .`, `mypy app` and `python -m app.openapi --check` pass; the numeric baseline and the regression suite are not regenerated.

## 2. Web: swatch, tile URL and caption

Files: apps/web/src/config/theme.ts, apps/web/src/config/theme.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.tsx, apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.test.tsx, apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 2.1 FT: `theme.test.tsx` pins `layerTileAllowed: "#00c853"`; `MapView.test.tsx`: the swatch is green for a `required` layer. RG: red for `avoid` and for a layer without a category.
- [x] 2.2 FT in `LayerTilesOverlay.test.tsx`: a `required` layer's URL ends in `?v=3&p=required`. RG: an `avoid` one still ends in `?v=3`, and moving the opacity builds no new overlay.
- [x] 2.3 FT in `report.test.tsx`: the map page of a `required` layer reads "en verde" / "in green" and not "en rojo" / "in red"; an `avoid` one the opposite.
- [x] 2.4 Implement D4, D5 and the swatch; remove the comment "The API paints the tiles red whatever the category" (`MapView.tsx`). 2.1 to 2.3 green. Mutant: always use `legend.avoid` in `sections.tsx` → red.
- [ ] 2.5 `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
