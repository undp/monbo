## ADDED Requirements

### Requirement: A geo file is read only as its declared format

`POST /farms/import` SHALL choose how to read a file from its declared extension and
SHALL reject a file whose contents are not that format before handing it to the
geospatial reader (GDAL).

- A GeoJSON (`.geojson`, `.json`) SHALL parse as JSON whose top value is a GeoJSON
  object (a `FeatureCollection`, a `Feature`, or a geometry).
- A KML (`.kml`) SHALL parse as XML whose root element is `kml`.
- A KMZ (`.kmz`) and a zipped Shapefile (`.zip`) SHALL be a ZIP archive whose members'
  extensions belong only to that family (a KMZ: `.kml`; a Shapefile zip: the Shapefile
  sidecar extensions such as `.shp`, `.shx`, `.dbf`, `.prj`, `.cpg`), directories
  aside.
- A file that does not match its declared format SHALL be answered with the error code
  `malformed_file`, a message and parameters, in the same shape as the other
  whole-file problems (400).

In addition, the geospatial reader SHALL be restricted, on the import path and the
admin raster-upload path, to the formats the app uses: the drivers and virtual file
systems the app does not need SHALL NOT be available. Reading a valid GeoJSON, KML,
KMZ or zipped Shapefile, and uploading a valid raster, SHALL keep working.

#### Scenario: A file whose contents are not GeoJSON

- **WHEN** a file named `farms.geojson` whose contents are not a GeoJSON document is
  uploaded to `POST /farms/import`
- **THEN** the response is 400 with the error code `malformed_file`

#### Scenario: A Shapefile zip whose members are not a Shapefile

- **WHEN** a `.zip` is uploaded whose `.shp` member is not a Shapefile
- **THEN** the response is 400 (`malformed_file` or `no_shapefile`)

#### Scenario: A valid GeoJSON still imports

- **WHEN** a valid GeoJSON `FeatureCollection` of polygons is uploaded
- **THEN** it is read as before and its features are returned

#### Scenario: A valid Shapefile zip still imports

- **WHEN** a valid zipped Shapefile with its `.shp`, `.shx`, `.dbf` and `.prj` is
  uploaded
- **THEN** it is read as before and its features are returned
