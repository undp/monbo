## Why

`POST /farms/import` hands the uploaded bytes to the geospatial reader (GDAL, through
`pyogrio` / `geopandas`), which chooses how to read a file from its contents. The route
declares the format by the file's extension, so the two can disagree. The import should
read a file only as the format its name declares, and the reader should be limited to
the formats the app actually uses.

This is a robustness fix released to `main` as **2.1.3**. The technical detail is kept
in a private advisory, so the PR description stays minimal because the repository is
public. The broader request-size hardening is a separate change to `dev`
(`harden-public-api`).

## What Changes

- **A geo file is read only as its declared format.** Before the reader is called,
  `import_geo_file` validates that the content matches the declared extension: a
  GeoJSON parses as JSON with a GeoJSON top value; a KML parses as XML with a `kml`
  root; a KMZ or zipped Shapefile is a ZIP whose members' extensions belong only to
  that family. A mismatch is the coded error `malformed_file` (400).
- **The geospatial reader is restricted to the formats the app uses.** Drivers and
  virtual file systems the app does not need are not registered, on the import and
  raster-upload paths. Reading a valid GeoJSON, KML, KMZ or Shapefile, and uploading a
  valid raster, keep working.
- **Release machinery:** version 2.1.2 -> 2.1.3 across the four `package.json` /
  `pyproject.toml` and the `FastAPI(version=...)` in `app/main.py`; a `CHANGELOG.md`
  entry.

## Non-goals

- Request-size limits (farm count, per-farm area, vertices, body size): the
  `harden-public-api` change to `dev`.
- Any change to how valid geo files are parsed or to the features returned.
- `docs/` pages.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `geo-file-import`: the import route reads a file only as its declared format and the
  geospatial reader is restricted to the formats the app uses; a mismatch is a
  `malformed_file` error.

## Impact

- API: `app/modules/farms/geo_import.py` (`import_geo_file`, the content check and the
  ZIP-member check), the reader restriction applied once at process start so it also
  covers `app/modules/admin/ingestion.py`, and their tests.
- Contract: a new `malformed_file` value in the geo-import error code (a string field),
  so `openapi.json` / `schema.d.ts` are unlikely to change; regenerate and commit if
  they do.
- Version: 2.1.2 -> 2.1.3 in the four package files and `app/main.py`; `CHANGELOG.md`.
- Release: hotfix branched off `main`, PR to `main` (deploys prod on merge), then
  back-merge to `dev`.
