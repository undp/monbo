# geo-file-import Specification

## Purpose
How the API reads a geo file (GeoJSON, KML, KMZ or a zipped Shapefile) into farm features at `POST /farms/import`: formats, coordinate systems, geometry types, limits, and the error codes the web translates.
## Requirements
### Requirement: The API reads geo files

`POST /farms/import` SHALL take one file (multipart) and accept these formats: GeoJSON (`.geojson`, `.json`), KML, KMZ and a Shapefile in a `.zip`.
- A `.zip` SHALL be read without extracting it to disk, and every `.shp` in it SHALL be read, so points and polygons can come as two Shapefiles in one `.zip`.
- Every layer of a KML or KMZ (its folders) SHALL be read.
- The answer SHALL list each feature, in file order, with its 1-based position, its attributes (JSON-safe: dates as ISO text, non-finite numbers as null), and its geometry as 2D WKT in EPSG:4326 with its type (`Point`, `Polygon` or `MultiPolygon`).
- An attribute whose values have more than one JSON type across the features (numbers in some, text in others) SHALL come back, in every feature, as the text written in the file, never parsed into a number or a boolean; a list or an object is joined as before. An attribute whose values all have one type SHALL be read as before.

#### Scenario: Points and polygons in one zip

- **WHEN** a `.zip` holds a Shapefile of 4 polygons and one of 1 point
- **THEN** the answer lists the 5 features with their attributes

#### Scenario: KML with altitude

- **WHEN** a KML's coordinates carry an altitude
- **THEN** the WKT is 2D

#### Scenario: A GeoJSON column that mixes numbers and text

- **WHEN** a GeoJSON's features have `"productionQuantity": 1500` and one has `"productionQuantity": "1.200"`
- **THEN** that feature comes back with `productionQuantity` `"1.200"`, as text, and the others with `"1500"`

#### Scenario: A GeoJSON column of numbers only

- **WHEN** every feature of a GeoJSON has a number in `productionQuantity`
- **THEN** each comes back with that number

### Requirement: Coordinates come in EPSG:4326

The API SHALL reproject every geometry to EPSG:4326. A GeoJSON, KML or KMZ without a CRS SHALL be read as EPSG:4326. A Shapefile without a `.prj` SHALL be rejected, since its coordinates could be in any CRS.

#### Scenario: Shapefile in UTM

- **WHEN** a Shapefile's `.prj` is UTM 17S
- **THEN** its geometries come back in longitude and latitude

#### Scenario: Shapefile without .prj

- **WHEN** a `.zip`'s Shapefile has no `.prj`
- **THEN** the upload is rejected with the code `missing_prj`

### Requirement: Polygons keep their holes and parts

A Polygon SHALL keep its holes. A MultiPolygon of one part SHALL be returned as that Polygon, and one of several parts as a MultiPolygon: one farm of several parts. Lines, points collections and empty geometries SHALL be reported for that feature, with its attributes still returned, so the web can name it.

#### Scenario: MultiPolygon of two parts

- **WHEN** a feature is a MultiPolygon of two polygons
- **THEN** it comes back as a MultiPolygon, without errors

#### Scenario: A line

- **WHEN** a feature is a LineString
- **THEN** it comes back without a geometry and with the error `unsupported_geometry`

### Requirement: Problems come back as error codes

Problems with the whole file SHALL be answered with an error code, a message and parameters, so the web can say them in the user's language:
- `unsupported_format`, `unreadable_file`, `no_shapefile`, `missing_prj`, `no_features` and `archive_too_large` answer 400;
- `file_too_large` answers 413.

Problems with one feature (`empty_geometry`, `unsupported_geometry`) SHALL come back in that feature's `errors`. The upload SHALL be limited to 20 MB, and a `.zip` or `.kmz` to 200 MB uncompressed.

#### Scenario: Oversized upload

- **WHEN** the file is larger than 20 MB
- **THEN** the answer is 413 with the code `file_too_large`

#### Scenario: Zip bomb

- **WHEN** a `.zip` would expand to more than 200 MB
- **THEN** the answer is 400 with the code `archive_too_large`, without expanding it

### Requirement: A geo file is read only as its declared format

`POST /farms/import` SHALL choose how to read a file from its declared extension and
SHALL reject a file whose contents are not that format before handing it to the
geospatial reader (GDAL).

- A GeoJSON (`.geojson`, `.json`) SHALL parse as JSON whose top value is a GeoJSON
  object (a `FeatureCollection`, a `Feature`, or a geometry).
- A KML (`.kml`) SHALL parse as XML whose root element is `kml`.
- A KMZ (`.kmz`) and a zipped Shapefile (`.zip`) SHALL be a ZIP archive. A KMZ SHALL
  hold at least one `.kml` and every `.kml` SHALL have a `kml` root element; a Shapefile
  zip's `.shp` members SHALL start with the Shapefile file code. Other members (sidecars
  such as `.shp.xml`, icons, overlays, unrelated files) SHALL be tolerated and never read
  as a dataset; `__MACOSX/` entries and directories are ignored. A member counts as a
  `.shp` or `.kml` by the same rule whether it is being checked or read, whatever its
  base name (a member named just `.shp` included), so none is read without being checked.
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

#### Scenario: A Shapefile zip with extra members

- **WHEN** a valid zipped Shapefile also holds a `.shp.xml` sidecar and unrelated files
  such as `readme.txt`
- **THEN** it is imported and its features are returned

#### Scenario: A KMZ with non-kml members

- **WHEN** a valid KMZ also holds an icon image next to its `.kml`
- **THEN** it is imported and its features are returned

#### Scenario: A KMZ without a kml

- **WHEN** a `.kmz` holds no `.kml`, or a `.kml` whose root is not `kml`
- **THEN** the response is 400 with the error code `malformed_file`

#### Scenario: A valid GeoJSON still imports

- **WHEN** a valid GeoJSON `FeatureCollection` of polygons is uploaded
- **THEN** it is read as before and its features are returned

#### Scenario: A valid Shapefile zip still imports

- **WHEN** a valid zipped Shapefile with its `.shp`, `.shx`, `.dbf` and `.prj` is
  uploaded
- **THEN** it is read as before and its features are returned
