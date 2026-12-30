Hotfix, branched off `main`, released as 2.1.3 (PR to `main`, prod on merge), then
back-merged to `dev`. Keep the PR title and commit messages minimal (e.g. "harden
geo-file import").
Run API commands from `apps/api`.

## 1. Geo-import hardening

Files: apps/api/app/modules/farms/geo_import.py, apps/api/app/config/gdal.py (new, if
used), apps/api/app/main.py, apps/api/app/modules/admin/ingestion.py

- [x] 1.1 In `import_geo_file`, before any GDAL call, validate the content against the
  declared format (design D1): GeoJSON parses as JSON with a GeoJSON top value; KML
  parses as XML with a `kml` root; KMZ and the Shapefile zip are ZIPs whose members'
  extensions belong only to that family. On a mismatch raise
  `GeoImportError("malformed_file", …)` (400). Reuse the ZIP member list already read
  for the uncompressed-size check; cap the bytes the JSON/XML sniff parses.
- [x] 1.2 Restrict GDAL (design D2/D3): in one place that runs before any GDAL read
  (API startup and the raster-ingestion entry points), restrict the geospatial reader
  to the formats the app uses. Document the chosen mechanism in a comment. GeoTIFF and the local drivers keep working.
- [x] 1.3 Confirm `POST /farms/import` answers `malformed_file` as 400 in the coded
  shape; if the error response model needs the new code value, update it and
  regenerate the contract.

## 2. Release machinery

Files: package.json, apps/api/package.json, apps/web/package.json,
apps/api/pyproject.toml, apps/api/app/main.py, CHANGELOG.md

- [x] 2.1 Bump the version 2.1.2 → 2.1.3 in the four package files and in
  `FastAPI(..., version="2.1.3")` (`app/main.py`). Keep all five in step
  (`tests/test_app.py`, `GET /health`).
- [x] 2.2 Add a `CHANGELOG.md` entry under a new `## [2.1.3]` with today's date,
  in the house style, describing the hardening briefly (e.g. "the geo-file import now
  rejects a file whose contents are not the format its name declares"). Move the `## [Unreleased]` marker above it.
- [x] 2.3 If `openapi.json` / `schema.d.ts` changed from 1.3, regenerate with
  `pnpm contracts` and commit them together; otherwise confirm they are unchanged.

## 3. Tests

Files: apps/api/tests/modules/farms/*, apps/api/tests/modules/admin/* (ingestion)

- [x] 3.1 A document that is not the declared format, sent as `.geojson`, as `.kml`, and
  inside a `.zip` as the `.shp`, is refused (`malformed_file` / `no_shapefile`); a
  sentinel file the test creates is never read back.
- [x] 3.2 The reader restriction holds even if the content check were bypassed: the
  reader does not open such a document, makes no request to a local listener, and the
  unneeded drivers are not registered.
- [x] 3.3 Valid GeoJSON, KML, KMZ and zipped Shapefile still import (the existing
  example fixtures stay green), and a valid raster still uploads through the admin
  ingestion.
- [x] 3.4 `tests/test_app.py` (version parity) stays green at 2.1.3.

## 4. Checks

- [x] 4.1 `uv run pytest`, `uv run ruff check .`, `uv run black --check .`,
  `uv run mypy app`, `uv run python -m app.openapi --check` (from `apps/api`).
- [x] 4.2 `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`, `pnpm run build`, and
  the schema check (from `apps/web`) — only the version files change on the web side.
