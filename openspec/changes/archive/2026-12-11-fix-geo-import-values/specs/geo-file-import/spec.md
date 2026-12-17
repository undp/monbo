## MODIFIED Requirements

### Requirement: The API reads geo files

`POST /farms/import` SHALL take one file (multipart) and accept these formats: GeoJSON (`.geojson`, `.json`), KML, KMZ and a Shapefile in a `.zip`.
- A `.zip` SHALL be read without extracting it to disk, and every `.shp` in it SHALL be read, so points and polygons can come as two Shapefiles in one `.zip`.
- Every layer of a KML or KMZ (its folders) SHALL be read.
- The answer SHALL list each feature, in file order, with its 1-based position, its attributes (JSON-safe: dates as ISO text, non-finite numbers as null), and its geometry as 2D WKT in EPSG:4326 with its type (`Point`, `Polygon` or `MultiPolygon`).
- An attribute whose values have more than one JSON type across the features (numbers in some, text in others) SHALL come back, in every feature, as the text written in the file, never parsed into a number, a boolean or a list. An attribute whose values all have one type SHALL be read as before.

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
