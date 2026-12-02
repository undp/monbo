Groups 1, 2 and 3 write disjoint files, except that group 3 reads what group 2 writes.
All tests run with `uv run pytest` from `tools/update-gfw-tmf`. They are not in CI, by
design (design.md, "Testing"); the coder pastes their output in its report.

## 1. Tooling

Files: tools/update-gfw-tmf/pyproject.toml, tools/update-gfw-tmf/uv.lock

- [x] 1.1 Confirm that `geemap.ee_export_image` in the locked geemap (0.38.9) still takes
  `crs` and `crs_transform`, and that `numpy` is in `uv.lock`. If either is false, stop with
  `PLAN CONFLICT:`.
- [x] 1.2 Add a `[dependency-groups] dev = ["pytest==9.2.0"]` group and a
  `[tool.pytest.ini_options] testpaths = ["tests"]`. Relock with `uv lock`.
  - Done when: the `gdal` entry of `uv.lock` doesn't move (`git diff uv.lock` shows no
    change to its `name = "gdal"` block).

## 2. Masking, grid and self-checks

Files: tools/update-gfw-tmf/run.py, tools/update-gfw-tmf/config_example.py

- [x] 2.1 Extract the loss expressions into `gfw_loss(ee, asset_id, baseline)` and
  `tmf_loss(ee, asset_id, baseline)`. Each returns `(raw, binary)`, where `binary` is
  `raw.gt(baseline).selfMask()`.
  - `GFWDownloader` and `TMFDownloader` use them and keep their exact expression and
    export call.
- [x] 2.2 Add `apply_forest_mask(ee, raw, binary, forest_asset_id)`, written exactly as in
  design D1:
  - `ee.Image(forest_asset_id).select("Map").eq(1).unmask(0)`;
  - then `.reduceResolution(reducer=ee.Reducer.max(), maxPixels=1024)`;
  - then `.reproject(raw.projection())`;
  - finally `binary.updateMask(forest)`.
- [x] 2.3 Add `GridReference.from_raster(path)`, which reads the CRS WKT, geotransform and
  size with GDAL. It exposes:
  - `crs_transform`: `[px, 0, ox, 0, -px, oy]`;
  - `proj_win`: `[ulx, uly, lrx, lry]`.
- [x] 2.4 Add `GFWForestMaskDownloader` and `TMFForestMaskDownloader`, subclasses of the
  unmasked downloaders that apply the mask after binarizing and before the clip.
  - `export_tile` passes `crs=self.grid.crs` and `crs_transform=self.grid.crs_transform`,
    without `scale`, only when `self.grid` is set.
  - `merge_and_compress_tiles` passes `projWin=self.grid.proj_win` to `gdal.Translate`,
    also only when `self.grid` is set.
  - The unmasked downloaders keep `self.grid = None`.
- [x] 2.5 Add `verify_output(path, reference_path)` and `OutputCheckError`. It reads row
  blocks of at most 1024 rows from both rasters and checks, in order:
  - the grid (CRS, geotransform and size);
  - binary values, with `np.isin(values, (0, 1))`;
  - the subset, with `np.any((masked == 1) & (reference != 1))`.
  - The error names the check and the first offending `(row, col)`.
  - On success it returns and logs the `1` counts of both rasters.
- [x] 2.6 In `run()` of the masked downloaders, call `verify_output` after the merge. On
  `OutputCheckError`, delete the output file and re-raise.
- [x] 2.7 `main()` and `config_example.py`:
  - `EXECUTE_FOR` accepts `GFW`, `TMF`, `GFW_GFC2020` and `TMF_GFC2020`;
  - new keys `FOREST_MASK_ASSET_ID` (default `"JRC/GFC2020/V4"`), `GFW_REFERENCE_RASTER`
    and `TMF_REFERENCE_RASTER`. Defaults are the Git-tracked rasters, resolved from the
    tool directory;
  - the outputs are `gfw_gfc2020.tif` and `tmf_gfc2020.tif`;
  - the `ValueError` lists the four targets.

## 3. Tests

Files: tools/update-gfw-tmf/tests/__init__.py, tools/update-gfw-tmf/tests/conftest.py, tools/update-gfw-tmf/tests/fake_ee.py, tools/update-gfw-tmf/tests/test_forest_mask.py, tools/update-gfw-tmf/tests/test_verify_output.py, tools/update-gfw-tmf/tests/test_main.py

Every test below is new behaviour: all are fix tripwires. Each is observed red on the
pre-change tree (the symbols don't exist), then falsified with its mutant on the
post-change tree through `falsify.mjs`.

- [x] 3.1 `fake_ee.py`: a stub `ee` whose `Image`, `ImageCollection` and `Reducer` return
  nodes that record `(method, args, kwargs)` and their parent. `conftest.py` installs it as
  `sys.modules["ee"]` and stubs `geemap` before importing `run`.
- [x] 3.2 `test_forest_mask.py`:
  - **(a)** The mask reads `JRC/GFC2020/V4`, band `Map`, `eq(1)`, `unmask(0)`.
    Mutant: `--find '.select("Map").eq(1)' --replace '.select("Map").eq(0)'`.
  - **(b)** The reducer is `max`.
    Mutant: `--find 'reducer=ee.Reducer.max()' --replace 'reducer=ee.Reducer.mean()'`.
  - **(c)** The reprojection targets the raw loss projection.
    Mutant: `--find '.reproject(raw.projection())' --replace '.reproject(binary.projection())'`.
  - **(d)** The masked image is `binary.updateMask(forest)`.
    Mutant: `--find 'binary.updateMask(forest)' --replace 'binary'`.
  - **(e)** The GFW and TMF masked downloaders binarize with `gt(20)` and `gt(2020)`
    respectively, before the mask.
    Mutant: `--find 'self.baseline_year: int = 20 ' --replace 'self.baseline_year: int = 19 '`
    (the coder keeps that literal with its trailing space, or adapts the pair to the line
    it writes and says so).
- [x] 3.3 `test_forest_mask.py`, export grid:
  - **(a)** With `geemap.ee_export_image` patched, a masked downloader exports each tile
    with the reference `crs` and `crs_transform` and no `scale`.
    Mutant: `--find 'crs_transform=self.grid.crs_transform' --replace 'crs_transform=None'`.
  - **(b)** An unmasked downloader still exports with `scale=30` and no `crs_transform`
    (regression guard for layers 0/1).
- [x] 3.4 `test_verify_output.py`, using GDAL on 8 × 8 GeoTIFFs in `tmp_path`:
  - **(a)** A valid subset passes and returns both `1` counts.
  - **(b)** A `2` pixel fails the binary check, naming `(row, col)`.
    Mutant: `--find 'np.isin(values, (0, 1))' --replace 'np.isin(values, (0, 1, 2))'`.
  - **(c)** A `1` where the reference has `0` fails the subset check, naming the pixel.
    Mutant: `--find '& (reference != 1)' --replace '& (reference == 2)'`.
  - **(d)** A shifted origin, or a different size, fails the grid check.
  - **(e)** A raster taller than one block (2050 rows, 1 column) with the offending pixel
    in the last block is still caught.
- [x] 3.5 `test_main.py`:
  - **(a)** On `OutputCheckError` the output file is deleted and the error propagates.
    Mutant: the `os.remove` of the output in the failure branch, replaced by `pass`.
  - **(b)** `main()` dispatches `GFW_GFC2020` and `TMF_GFC2020` to the masked downloaders
    with `gfw_gfc2020.tif` and `tmf_gfc2020.tif`.
  - **(c)** An unknown target raises `ValueError` listing the four targets.
- [x] 3.6 Run `uv run pytest` from `tools/update-gfw-tmf` and paste its output in the report.

## 4. Documentation of the tool

Files: tools/update-gfw-tmf/README.md

- [x] 4.1 The README gains:
  - a "Forest-masked targets" section: what they compute, the any-forest rule and why, the
    reference grid, the three self-checks and the GFC2020 V4 citation and terms;
  - `EXECUTE_FOR` and the new config keys in "Configuration";
  - the masked outputs in "Output";
  - `JRC/GFC2020/V4` in "Dataset Information";
  - a "Tests" paragraph: `uv run pytest`, not run in CI, and why;
  - a "Publishing a masked raster" paragraph for admins: it is created as a **new** layer
    in `deforestation` from `/admin`, never replacing GFW or TMF. Its fields:
    - the coverage period of its loss dataset;
    - a `dataset_version` naming both datasets
      (e.g. `GFC-2023-v1.11, masked with JRC GFC2020 V4`);
    - a reference to `https://forobs.jrc.ec.europa.eu/GFC` and the JRC citation in its
      considerations.

    Link to `docs/maps.md#managing-layers-in-the-admin`.

## Must not

- Change the expression, export or output of the `GFW` and `TMF` targets.
- Touch `apps/`, `docs/`, CI or the Git-tracked rasters.
- Run Earth Engine, generate or commit rasters, or touch `index.json` and metadata (D12 of
  #192: generating and publishing layers is up to each country's admin).
