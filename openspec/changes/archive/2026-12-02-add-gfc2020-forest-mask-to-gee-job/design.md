## Context

`tools/update-gfw-tmf/run.py` is an offline Earth Engine job that turns GFW and TMF loss
years into the binary rasters the API analyses. It never runs at request time and has no
tests and no CI job. CI classifies only `apps/api`, `apps/web`, `infra` and `ci.yml`
(`.github/workflows/ci.yml`, `changes` job).

What it does today:

- **GFW** (`run.py:226-237`): `ee.Image(asset).select("lossyear").gt(20).selfMask()`, clipped
  to the countries from `USDOS/LSIB_SIMPLE/2017` (`run.py:68-74`).
- **TMF** (`run.py:246-257`): `ee.ImageCollection(asset).mosaic().gt(2020).selfMask()`, clipped
  the same way.
- **Download** (`run.py:94-119`): tiles from `countries.geometry().coveringGrid(proj, scale=72000)`,
  each exported with `geemap.ee_export_image(self.data, scale=30, region=tile, file_per_band=False)`,
  with no `crs` and no `crs_transform`.
- **Merge** (`run.py:153-167`): `gdal.BuildVRT` then `gdal.Translate` with `COMPRESS=LZW`.
- **Entry point** (`run.py:260-284`): `main()` picks `GFW` or `TMF` from `config.EXECUTE_FOR`.
  The asset ids come from `config_example.py` (`UMD/hansen/global_forest_change_2023_v1_11`,
  `projects/JRC/TMF/v1_2023/DeforestationYear`).
- **`from osgeo import gdal`** is a module-level import (`run.py:8`).

The Git-tracked outputs (`gdalinfo`, 2026-12-01) don't share a grid, so the export grid
depends on the dataset:

| Raster | Size | CRS | Pixel | Origin | Compression | NoData |
|---|---|---|---|---|---|---|
| `gfw.tif` | 93601 × 72001 | EPSG:4326 | 0.000269494585236° | (-92.0372368736, 14.0279950288) | LZW | none |
| `tmf.tif` | 93601 × 69600 | EPSG:4326 | 0.000269494585236° | (-91.8437546484, 13.5825270959) | LZW | none |

- **Pixel size:** both use 30 m at the equator, not the native 0.00025°.
- **Origins:**
  - GFW's origin is a whole number of pixels from (-180, 80): 326400 and 244800 pixels.
  - TMF's origin is a whole number of pixels from (0, 0): -340800 and 50400 pixels.

GFC2020 V4 is `ee.Image('JRC/GFC2020/V4')`, one band `Map`, value `1` = forest, 10 m pixels
(Earth Engine catalog entry `JRC_GFC2020_V4`, read 2026-12-01). It is free to use with
attribution: Bourgoin et al. (2026), "Global map of forest cover 2020 – version 4", JRC,
DOI 10.2905/JRC.3KATEH8.

`geemap.ee_export_image` accepts `crs` and `crs_transform`. The signature was read in
geemap 0.38.5, `geemap/common.py:62-76`; the lock pins 0.38.9, and task 1.1 re-checks it.

## Goals / Non-Goals

**Goals:**

- Two new targets, `GFW_GFC2020` and `TMF_GFC2020`, that output the same loss as `GFW` and
  `TMF`, kept only where GFC2020 V4 was forest in 2020.
- The output lies on the exact grid of the matching Git-tracked raster. Then every masked
  pixel lines up with one pixel of layer 0 or 1, and the job can prove masked ⊆ unmasked.
- The job refuses to leave a raster that breaks any guarantee: binary, on the reference
  grid, a subset of the reference.
- Automated tests for the new logic, deterministic, with no network.

**Non-Goals:** see the proposal. In particular, `GFW` and `TMF` keep their current
behaviour: no pinned grid and no checks, since their output is the reference itself.

## Decisions

### D1. Any-forest resampling, done in Earth Engine on the native loss grid

The forest map comes to the loss grid with this expression:

```python
forest = (
    ee.Image(forest_asset_id).select("Map").eq(1).unmask(0)
    .reduceResolution(reducer=ee.Reducer.max(), maxPixels=1024)
    .reproject(loss.projection())
)
masked = loss_binary.updateMask(forest)
```

Here `loss` is the raw loss image before binarization: GFW `lossyear`, the TMF mosaic.

- **Why this rule.** `max` over the 10 m cells inside a loss pixel makes the pixel forest
  when any part of it was forest in 2020. The user chose this rule (answer to question 1,
  2026-12-01). It never drops real forest loss because of resampling. With the 0 %
  threshold (D3 of #192), over-flagging is the safe direction.
- **Why the native grid.** The mask goes on the native loss grid (0.00025°), before the
  export resamples to the 30 m grid. The export then samples the masked image exactly
  where it samples the unmasked one, so masked ⊆ unmasked holds pixel by pixel.
- **Alternatives rejected:**
  - Majority (`mean ≥ 0.5`): it misses loss on forest edges, which is the error the
    report can't afford.
  - Mask at 10 m and export at 10 m: the rasters grow 9×, the per-country uploads come
    close to the 500 MB limit (`docs/maps.md`, "Raster requirements"), and the result no
    longer lines up with layers 0 and 1.
  - Mask locally with rasterio after downloading GFC2020: that moves tens of GB of 10 m
    data off Earth Engine for no gain in accuracy.

### D2. Grid pinned to the reference raster

The masked targets take a `reference_raster` path, `apps/api/app/maps/layers/rasters/gfw.tif`
or `tmf.tif`, overridable in `config.py`. `GridReference.from_raster(path)` reads its CRS,
geotransform and size with GDAL.

- **Export:** every tile is exported with `crs=<reference CRS>`,
  `crs_transform=[px, 0, ox, 0, -px, oy]` and no `scale`.
- **Merge:** `gdal.Translate` uses `projWin` set to the reference bounds and the same
  `COMPRESS=LZW`. The output then has the reference's size and origin.
- **Alternative rejected:** keeping the current unpinned export. GFW's grid comes from the
  dataset's own origin and TMF's from (0, 0), and the masked target can't be guaranteed to
  land on either. The subset check needs pixel alignment.

### D3. Self-checks after the merge, done in blocks

`verify_output(output_path, reference)` reads the output and the reference in row blocks,
so memory stays bounded on a 93601 × 72001 raster. It raises `OutputCheckError` naming the
check and the first offending pixel:

1. **Grid:** same CRS, geotransform and size as the reference.
2. **Binary:** every value is in `{0, 1}`, written as `np.isin(values, (0, 1))`. The
   output, like the reference, declares no nodata, and masked pixels are written as `0`.
3. **Subset:** `np.any((masked == 1) & (reference != 1))` is false.

On failure the job deletes the output file and re-raises: a raster that fails a check
never stays in `output/`.

It also logs the count of `1` pixels in the output and in the reference, as evidence of how
much the mask removes.

### D4. Configuration

`config_example.py`:

- `EXECUTE_FOR` accepts `"GFW"`, `"TMF"`, `"GFW_GFC2020"` and `"TMF_GFC2020"`.
- New keys:
  - `FOREST_MASK_ASSET_ID`, defaulting to `"JRC/GFC2020/V4"`;
  - `GFW_REFERENCE_RASTER` and `TMF_REFERENCE_RASTER`, defaulting to the Git-tracked
    rasters, resolved from the tool directory.

The masked GFW target writes `gfw_gfc2020.tif` and the masked TMF target `tmf_gfc2020.tif`.
The loss asset ids stay `GFW_ASSET_ID` and `TMF_ASSET_ID`: the masked targets must use the
same ones as the reference (decision 2a). An unknown `EXECUTE_FOR` still raises the
existing `ValueError`, now listing all four targets.

### D5. Structure

The loss expressions move into two small functions, `gfw_loss(ee, asset_id, baseline)` and
`tmf_loss(ee, asset_id, baseline)`. `apply_forest_mask(ee, loss_raw, loss_binary,
forest_asset_id)` builds the D1 expression, and the downloaders call these functions.

Passing the `ee` module in is what lets the tests stub it. `from osgeo import gdal` stays,
but `import numpy as np` is added for the checks. numpy already ships with geemap's
dependency tree, and task 1.1 confirms it is in `uv.lock`.

### Testing

- **Runner.** pytest goes into a `dev` dependency group of `tools/update-gfw-tmf/pyproject.toml`,
  pinned to `pytest==9.2.0`, the API's pin (`apps/api/pyproject.toml:26`), with `uv.lock`
  refreshed. The tests live in `tools/update-gfw-tmf/tests/` and run with `uv run pytest`
  from the tool directory.
- **Earth Engine is stubbed.** A fake `ee` module records the expression tree, so the
  tests assert:
  - the reducer;
  - the reprojection target;
  - the mask;
  - the baseline;
  - the `crs`/`crs_transform` passed to the export (`geemap.ee_export_image` is patched).
- **The self-checks run for real.** They use GDAL on small GeoTIFFs the tests write to
  `tmp_path`.
- **Not in CI**, a decision recorded in the PR. The GDAL bindings must match the
  runner's system libgdal (`tools/update-gfw-tmf/README.md`, "GDAL version matching"), and
  adding a CI job means a new workflow job plus a ruleset decision. Nothing the job writes
  reaches users without an admin upload, and every upload goes through the admin's own
  binary and pixel-size checks (`docs/maps.md`, "Raster requirements"). The coder runs
  `uv run pytest` here and pastes the output in its report.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `tools/update-gfw-tmf/run.py` | An unpinned export grid makes the masked raster misaligned with layers 0/1, so masked ⊆ unmasked can't be checked and per-farm results drift for reasons other than the mask. | `gdalinfo` origins above; `run.py:113-119` |
| `tools/update-gfw-tmf/run.py` | `cleanup_tiles` runs in `finally` and `rmdir`s `temp/`. A check failure must not leave a half-trusted raster behind. | `run.py:180-204` |
| `tools/update-gfw-tmf/run.py` | The `GFW`/`TMF` targets must keep producing byte-identical rasters, or the next refresh of layers 0/1 shifts. | D4 of #192 |
| `tools/update-gfw-tmf/pyproject.toml`, `uv.lock` | GDAL is a range, not a pin, and Dependabot ignores it. Relocking must not move the `gdal` entry. | `pyproject.toml` comment; README "Dependency updates" |
| `tools/update-gfw-tmf/README.md` | No known hazard. | — |
| `tools/update-gfw-tmf/config_example.py` | No known hazard. `config.py` is the operator's local copy and is never committed. | — |

## Data shape / API contract / cross-stack wiring

- Data shape: N/A. No stored data changes; the output is a GeoTIFF.
- API contract: N/A. The API is untouched.
- Cross-stack wiring: N/A. The job is offline; its output reaches the app only when a
  country's admin uploads it as a layer.

## Signal tracing

The new signal is `OutputCheckError`, the job's verdict on its own output.

- **Emitter:** `verify_output` in `run.py`, after `merge_and_compress_tiles`.
- **Consumer:** the operator running the job: the process exits non-zero and the output is
  deleted, so there is nothing to upload.
- **State change:** no raster in `output/`.
- **External record:** the job's log (the check, the first offending pixel, and the `1`
  counts on success).

## Risks / Trade-offs

- **The reference was made from a different loss version than the config names.** Then the
  subset check fails loudly: that is the purpose of the check. → The operator reports it;
  the plan goes back to the planner and is never relaxed silently.
- **Any-forest keeps more loss than majority would.** → Accepted by decision 1a. The README
  explains the rule and its direction.
- **The tests stub Earth Engine**, so they can't catch a wrong band name in the real asset.
  → The band and value were read from the catalog (2026-12-01), and the real run in
  first real run surfaces any mismatch at once (`Image.select` fails).
- **The tool's tests don't run in CI.** → Declared in the PR, with the local run's output.
  The admin's upload checks still guard what reaches users.

## Migration Plan

None: an offline tool. Rollback is reverting the commit.

## Open Questions

None. Questions 1–4 of the unit were answered by the user on 2026-12-01.
