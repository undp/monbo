## Context

- `validate_raster` (`apps/api/app/modules/layers/processing.py:188`) opens the staged
  file with `rasterio.open(path, driver="GTiff")` (`:207`), checks the band count, the
  dtype and the CRS, then scans every window (`:254-260`).
- `set_nodata` (`:313-315`) opens with `rasterio.open(path, "r+")`; `convert_to_cog`
  (`:318-326`) opens with `rasterio.open(src_path)` to read `NBITS` and copies with
  `rasterio.shutil.copy(str(src_path), str(dst_path), driver="COG", **options)`;
  `verify_same_pixels` (`:329-332`) opens both files with `rasterio.open(original)` and
  `rasterio.open(converted)`.
- `IngestionError(code, message, **params)` (`:48-60`) becomes the job's `error`, a
  `JobIssue` with `code`, `message`, `params` (`apps/api/app/modules/admin/models.py:341-350`).
- The admin web translates an issue by code with `admin:raster:issues:<code>` and falls
  back to the API's English message (`apps/web/src/components/page/admin/RasterUploadSection.tsx:63-75`).
  The texts live under `raster.issues` in `apps/web/src/locales/{es,en}/admin.json:616-634`.
- Fixed values go in `apps/api/app/config/constants.py` (CLAUDE.md, Code conventions),
  next to `RequestLimits` (`constants.py:15-29`).
- Real layers (measured locally with rasterio): GFW 93,601 × 72,001 (6.74 billion
  pixels), TMF 93,601 × 69,600 (6.51), IDEAM 45,205 × 61,618 (2.79), the others below 1.
  A 10 m layer for all of Colombia would be about 25 billion.

## Decisions

### D1. The cap

`class RasterLimits` in `constants.py` with `MAX_PIXELS = 50_000_000_000` (decision):
room for a 10 m layer of a large country, and far below a raster that declares
trillions of pixels.

### D2. Where it is checked

In `validate_raster`, right after the CRS check and before the nodata handling and the
scan, with the literal condition `src.width * src.height > RasterLimits.MAX_PIXELS`:

```python
raise IngestionError(
    "too_many_pixels",
    f"The raster has {src.width} x {src.height} pixels, more than the maximum of "
    f"{RasterLimits.MAX_PIXELS}",
    width=src.width,
    height=src.height,
    maxPixels=RasterLimits.MAX_PIXELS,
)
```

`RasterLimits` is read at call time (the class attribute, not a copied module
constant), so a test can lower it with `monkeypatch.setattr`.

### D3. The driver on every open

- `set_nodata`: `rasterio.open(path, "r+", driver="GTiff")`.
- `convert_to_cog`: `with rasterio.open(src_path, driver="GTiff") as src:` reads `NBITS`
  and, inside the same `with`, `rasterio.shutil.copy(src, str(dst_path), driver="COG", **options)`
  copies from the opened dataset.
- `verify_same_pixels`: `rasterio.open(original, driver="GTiff")` and
  `rasterio.open(converted, driver="GTiff")` (a COG is a GeoTIFF).

### D4. The admin text

`raster.issues.too_many_pixels` in both locales:

- es: «El raster tiene {{width, number(useGrouping: always)}} × {{height, number(useGrouping: always)}} píxeles, más que el máximo de {{maxPixels, number(useGrouping: always)}}. Recórtalo a la zona de la capa o divídelo.»
- en: "The raster has {{width, number(useGrouping: always)}} × {{height, number(useGrouping: always)}} pixels, more than the maximum of {{maxPixels, number(useGrouping: always)}}. Crop it to the layer's area or split it."

`useGrouping: always` groups thousands in plain `es` too, as the parse refusals do
(`apps/web/src/locales/es/common.json:99`).

## Data shape, API contract, cross-stack wiring

N/A for the contract: `JobIssue.code` is a string, so a new code changes no model,
`openapi.json` or `schema.d.ts`. The cross-stack wiring is the translation key of D4,
read by the existing lookup.

## Signal tracing

The change introduces the issue code `too_many_pixels`.

- **Emitter:** `validate_raster`, as an `IngestionError` that the ingestion job stores
  as its `error`.
- **Consumer:** the admin web, which shows `admin:raster:issues:too_many_pixels`.
- **State change:** the job ends `failed`; the layer keeps its current raster and the
  staging file is removed (existing behaviour of a failed validation).
- **External record:** the job status the admin sees in the layer editor.

## Hazards

- `apps/api/app/modules/layers/processing.py`: bit-packed rasters (`ecuador2.tif`,
  2-bit) need `NBITS=8` on conversion (`processing.py:321-325`); copying from the opened
  dataset must keep that, guarded by `test_bit_packed_rasters_are_converted`
  (`apps/api/tests/modules/admin/test_ingestion.py:178`). The GTiff-only first open
  already has a guard (`test_only_the_gtiff_driver_parses_uploads`, `:371`).
- `apps/api/app/config/constants.py`: none known.
- `apps/api/tests/modules/admin/test_ingestion.py`: none known.
- `apps/web/src/locales/{es,en}/admin.json`: parity is enforced by
  `apps/web/src/locales/locales.test.ts`.

## Alternatives rejected

- Capping by file size alone: compression makes size a poor proxy for work.
- Checking pixels after the scan: the scan is the cost to avoid.
- A cap per country: one global slot serves every country, so one cap fits.

## Failure modes

- A legitimate raster above 50 billion pixels is refused with a clear text; the admin
  crops or splits it.
- A wrong driver name would refuse every upload: the existing success tests catch it.
