## Why

An admin raster upload is capped by size but not by pixel count. Validation walks every
2048 × 2048 window of the raster (`apps/api/app/modules/layers/processing.py:254-260`),
then converts it to a COG and compares every window again
(`processing.py:318-350`). A small, sparse or highly compressed GeoTIFF can declare far
more pixels than any real layer, and would hold the single ingestion slot for every
country (`apps/api/app/modules/admin/ingestion.py:381-403`) until someone cancels it.
The largest real layer today, GFW, has 93,601 × 72,001 pixels (about 6.7 billion).

Separately, only the first open of the staged file names the GeoTIFF driver
(`processing.py:207`). `set_nodata`, `convert_to_cog` and `verify_same_pixels` reopen it
letting GDAL pick the driver (`processing.py:314, 320, 326, 332`). The first open has
already proven the file is a GeoTIFF, so this is defence in depth, not a known flaw.

Both are admin-only: the routes require a country session.

## What Changes

- Validation refuses a raster of more than **50,000,000,000** pixels (width × height)
  with the coded issue `too_many_pixels`, before scanning any pixel. The admin sees it
  in their language.
- Every open of the staged file and of its converted COG names the GeoTIFF driver, and
  the COG copy reads from that opened dataset.

## Non-goals

- Changing the 500 MB upload size or the window size.
- Re-checking rasters already published.
- Public routes: nothing here changes them.

## Impact

- API: `apps/api/app/config/constants.py`, `apps/api/app/modules/layers/processing.py`,
  `apps/api/tests/modules/admin/test_ingestion.py`.
- Web: the issue text in `apps/web/src/locales/{es,en}/admin.json` and its test.
- No contract change: `JobIssue.code` is a free string (`apps/api/app/modules/admin/models.py:341-350`).
