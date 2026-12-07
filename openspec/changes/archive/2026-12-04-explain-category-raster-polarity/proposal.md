## Why

An admin who creates a category chooses between "what to avoid" and "what is allowed", and
separately uploads rasters of 0s and 1s, but nothing connects the two. The category editor
never says that "coinciding with the layer" means "lying on 1-pixels", and the raster section
says "1 = inside the layer" without saying whether that is good or bad for this layer. Nor
does either say that nodata pixels, and the part of a farm outside the raster, count as 0:
they hide findings under "what to avoid" and create findings under "what is allowed". A
category set up the wrong way round, or a raster painted the wrong way round, gives every
farm the opposite result without any error. That is the silently wrong result this project
treats as worse than a crash.

## What Changes

- The category editor explains the polarity in terms of the raster: 1-pixels mark what the
  layer measures, 0-pixels the rest. Under "what to avoid" the finding is the share of the
  farm on 1-pixels. Under "what is allowed" it is the share on 0-pixels, nodata and the part
  outside the raster included.
- The threshold help and the result texts' help say, for the chosen polarity, which share is
  compared with the threshold and when each of the two results ("no findings", "with
  findings") is shown.
- The editor's preview adds a pixel grid: a small raster of 0s and 1s with a farm outline
  over it, its part that counts as a finding hatched, the finding's percentage, and the result
  chip that the analysis's own classification gives it under the form's threshold. Switching
  the polarity moves the hatching from the 1s to the 0s.
- The categories page states each polarity in the same terms (1-pixels or 0-pixels).
- The raster section of a layer explains, for the layer's saved category, what to paint with
  1, what each polarity makes of 0-pixels, and how nodata counts. It keeps today's generic
  text when the category is unknown.
- The methodology's categories section (`content/documentation/{es,en}/categories.md`) gains
  a "More detail" block on the raster's 0 and 1 and on how nodata and the part outside the
  raster count under each polarity.
- No change to the calculation, the API, the contract or the classification. A farm partly
  on nodata keeps today's result. There is no new result state.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layer-administration`: the category editor explains the polarity, threshold and result
  texts in terms of the raster's 0 and 1, and its preview adds a pixel grid; the categories
  page states the polarity the same way; the raster section explains what to paint with 1
  for the layer's category and how nodata counts.
- `methodology-documentation`: the categories section explains the raster's 0 and 1 and how
  nodata and the part outside the raster count under each polarity.

## Non-goals

- Changing how nodata or the part outside the raster is counted (`get_loss_area_fraction` in
  `apps/api/app/modules/layer_analysis/helpers.py`), or adding a third result state for farms
  partly on nodata. The user chose to explain the behaviour, not change it.
- Any API, contract or `openapi.json` change. `AdminCategory` already carries `polarity`.
- A pixel grid outside the category editor (the raster section and the methodology get text
  only).
- Changing the result classification (`apps/web/src/utils/layerResults.ts`).
- Editing `docs/`: the documenter stage owns it.

## Impact

- Web only: `apps/web/src/components/page/admin/` (`CategoryForm.tsx`, `CategoryPreview.tsx`,
  a new pixel-grid component, `CategoryCard.tsx`, `RasterUploadSection.tsx`,
  `AdminLayerEditorPageContent.tsx`), `apps/web/src/locales/{es,en}/admin.json`, and
  `apps/web/src/content/documentation/{es,en}/categories.md`.
- Tests beside each component, plus the existing parity (`locales.test.ts`), type-scale
  (`typeScale.test.ts`) and documentation (`documentation.test.ts`) suites.
- No new dependencies, environment variables or deployment steps.
