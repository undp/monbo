## Why

The design review of 10 Dec 2026 (AD4, AT3, PDF4) found that the layer form asks for a layer's
period in four places that are never synced: the years, the coverage period, the alias ("GFW
2020-2023") and the free-text "Fecha del contenido" ("Datos entre 2000 y 2023"). Resolution and
publication date are also typed twice (pixel size vs free-text "Resolución", dataset release date
vs free-text "Fecha de publicación"). The views then disagree: the results table says "GFW
2020-2023" while the picker and the map say "2021–2023". The user decided that every concept is
stored once. This first change fixes the contract: the API stops accepting and serving the
duplicated free texts, and the alias becomes the acronym alone.

## What Changes

- **BREAKING (contract):** `GET /maps` (`BaseMapData`) no longer has `resolution`, `contentDate` or
  `publishDate`. The web derives the resolution from `pixelSize` and the period from
  `periodStart`/`periodEnd`, and shows the publication date from `datasetReleaseDate` (later
  changes of this batch). `alias` is described as the acronym, without years.
- **BREAKING (admin contract):** `LayerAttributes` (body of `POST`/`PUT /admin/layers`) accepts only
  `name`, `alias`, `coverage`, `source` and `updateFrequency`. Sending `resolution`, `contentDate` or
  `publishDate` gets 422 (the model forbids unknown fields). `StoredAttributes` (in `GET
  /admin/layers`) drops the same three keys, and ignores them when a file still holds them.
- An alias with a 4-digit year from 1900 to 2100 gets 422 with "alias must not contain a year: the
  years come from the period". The web form mirrors the rule (change
  `admin-layer-form-single-period`).
- `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` are regenerated (`pnpm contracts`).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `layer-storage`: `GET /maps` serves the acronym and no free-text resolution, content date or
  publication date.
- `layer-administration`: a layer's texts are name, acronym, coverage, source and update frequency,
  and the acronym has no years.

## Impact

- API: `app/models/maps.py`, `app/modules/maps/router.py`, `app/modules/admin/models.py`,
  `app/modules/layers/categories.py`, `openapi.json`, and tests `tests/modules/layer_analysis/test_router.py`,
  `tests/modules/admin/test_layers.py`.
- Web: `src/api/schema.d.ts` only. The web code that reads the removed fields stops type-checking
  until `layer-label-from-period`, `admin-layer-form-single-period` and
  `layer-details-without-empty-fields` land; only the batch's final tree has to be green.
- Data: the files that still hold years in the alias or the three keys are cleaned by
  `layer-texts-migration`. Until that runs, an admin who edits such a layer is asked to remove the
  years from its alias.
- No analysis, numeric baseline, regression or acceptance result changes.
