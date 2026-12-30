## Context

`POST /farms/import` -> `import_geo_file` (`apps/api/app/modules/farms/geo_import.py`)
writes the upload to a temp file and opens it with `pyogrio.list_layers` /
`geopandas.read_file`. The reader picks how to read a file from its contents, while the
route declares the format by extension. No reader options are set anywhere in the app,
Dockerfiles or Terraform. `geo_import.py` is identical on `main` and `dev`.

Scope settled with the user: this hotfix carries only the import robustness fix (2.1.3
to `main`, prod on merge); the request-size limits are a separate change to `dev`.

## Goals / Non-Goals

**Goals**
- The import reads a file only as the format its name declares, and the reader is
  limited to the formats the app uses, on the import and the admin raster upload.
- Valid GeoJSON / KML / KMZ / Shapefile uploads and valid raster uploads are unchanged.

**Non-Goals**
- Request-size limits; any change to valid-file parsing.

## Decisions

### D1. Validate content against the declared format, before the reader

In `import_geo_file`, keyed off the declared extension (the route already derives the
format from the filename), before the temp file is handed to the reader:

- GeoJSON (`.geojson`, `.json`): the bytes parse as JSON and the top value is a GeoJSON
  object (a `type` of `FeatureCollection` / `Feature` / a geometry type).
- KML (`.kml`): parses as XML whose local root name is `kml`.
- KMZ (`.kmz`) / Shapefile (`.zip`): a valid ZIP (already opened for the
  uncompressed-size check) whose members' extensions are only the family's: `.kml` for
  a KMZ; `.shp/.shx/.dbf/.prj/.cpg/.sbn/.sbx/.qix` plus directories for a Shapefile zip.

A mismatch raises `GeoImportError("malformed_file", ...)` (400), in the existing
coded-error shape (`code`, `message`, `params`). The check reads only what it needs: the
JSON/XML sniff caps the bytes it parses; the ZIP check uses the member list already
read.

### D2. Restrict the geospatial reader to the formats the app uses

Drivers and virtual file systems the app does not need are not registered, on the
import and raster-upload paths. GeoTIFF (the admin raster) and the readers of the four
supported formats are not restricted. D1 is the primary control; D2 does not depend on
exact flag names and is pinned by tests on the driver list and on the reader's
behavior.

### D3. Where the restriction is set

A single place that runs before any reader is loaded: a small `app/config/gdal.py`
imported for its side effect from `app/__init__.py`, so both the public import and the
admin ingestion are covered. The tests import the same module and assert the behavior.

## Risks / Trade-offs

- **Option portability.** The exact settings depend on the GDAL build; D1 does not, and
  the tests pin the behavior, not the settings.
- **A legitimate file that trips the content check.** The checks accept exactly the
  four supported formats as they are produced by real tools; the existing happy-path
  tests (valid GeoJSON/KML/KMZ/Shapefile and the example fixtures) must stay green.

## Migration

None. No stored data changes. The only contract addition is the `malformed_file` code
value (a string), which does not change the response schema.
