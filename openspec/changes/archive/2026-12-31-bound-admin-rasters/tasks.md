Run API commands from `apps/api` and web commands from `apps/web`. Groups 1–2 (API code),
3 (web copy) and 4–5 (tests) are disjoint. The `falsify.mjs` commands run from the repo root.

## 1. Cap

Files: apps/api/app/config/constants.py

- [x] 1.1 Add `class RasterLimits` with `MAX_PIXELS = 50_000_000_000` after
  `RequestLimits` (design D1).

## 2. Validation and drivers

Files: apps/api/app/modules/layers/processing.py

- [x] 2.1 In `validate_raster`, after the CRS check and before the nodata handling, raise
  `IngestionError("too_many_pixels", ...)` with the literal condition
  `src.width * src.height > RasterLimits.MAX_PIXELS` and the params of design D2.
- [x] 2.2 Pass `driver="GTiff"` to every open in `set_nodata`, `convert_to_cog` and
  `verify_same_pixels`, and copy the COG from the opened dataset (design D3).

## 3. Admin text

Files: apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 Add `raster.issues.too_many_pixels` with the texts of design D4.

## 4. API tests

Files: apps/api/tests/modules/admin/test_ingestion.py

- [x] 4.1 Fix tripwire: with `RasterLimits.MAX_PIXELS` patched to `64 * 64 - 1`, a
  64 × 64 upload fails with `too_many_pixels` and params `width` 64, `height` 64,
  `maxPixels` 4095; the layer is untouched and no staging file is left. Red before
  the change (`RasterLimits` does not exist).
  Mutant: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/api/app/modules/layers/processing.py --find "src.width * src.height > RasterLimits.MAX_PIXELS" --replace "src.width * src.height > RasterLimits.MAX_PIXELS * 10" --test "cd apps/api && uv run pytest tests/modules/admin/test_ingestion.py -q"`.
- [x] 4.2 Regression guard: with the cap patched to exactly `64 * 64`, the same upload
  succeeds. Mutant: `--find "src.width * src.height > RasterLimits.MAX_PIXELS" --replace "src.width * src.height >= RasterLimits.MAX_PIXELS"`
  (same `--file` and `--test` as 4.1).
- [x] 4.3 Fix tripwire (red before the change, when the later opens name no driver): during a successful upload with `nodata` requested (so
  `set_nodata` runs), every `processing.rasterio.open` call passes `driver="GTiff"`
  (spy as in `test_only_the_gtiff_driver_parses_uploads`), and
  `processing.rasterio.shutil.copy` receives a dataset, not a path.
  Mutants (same `--file` and `--test`), each must turn it red:
  `--find "rasterio.open(path, \"r+\", driver=\"GTiff\")" --replace "rasterio.open(path, \"r+\")"`;
  `--find "rasterio.open(converted, driver=\"GTiff\")" --replace "rasterio.open(converted)"`.
- [x] 4.4 Keep green without changes: `test_bit_packed_rasters_are_converted` and every
  other test in the file.

## 5. Web test

Files: apps/web/src/locales/adminRasterIssues.test.ts

- [x] 5.1 Regression guard: with the app's i18n test setup, `admin:raster:issues:too_many_pixels`
  with `width` 300000, `height` 200000, `maxPixels` 50000000000 renders
  "300.000 × 200.000" and "50.000.000.000" in `es` and "300,000 × 200,000" and
  "50,000,000,000" in `en`.
  Mutant: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/web/src/locales/es/admin.json --find "{{maxPixels, number(useGrouping: always)}}" --replace "{{maxPixels}}" --test "cd apps/web && pnpm exec vitest run src/locales/adminRasterIssues.test.ts"`.

## 6. Checks

- [x] 6.1 From `apps/api`: `uv run pytest tests/modules/admin`, `uv run ruff check .`,
  `uv run black --check .`, `uv run mypy app`.
- [x] 6.2 From `apps/web`: `pnpm exec vitest run src/locales/adminRasterIssues.test.ts src/locales/locales.test.ts`
  and `pnpm run lint`.
