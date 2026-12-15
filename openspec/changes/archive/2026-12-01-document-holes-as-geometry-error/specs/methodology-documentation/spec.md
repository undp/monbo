## MODIFIED Requirements

### Requirement: The validation section covers every check

The polygon validation section SHALL explain, in plain language:

- **Invalid geometries:** an empty polygon, a polygon with fewer than 3 distinct points, a self-intersecting polygon, a hole outside its part's boundary, a polygon with holes (TRACES rejects them), parts of the same farm that overlap each other, and a point of more than 4 ha, which must be declared as a polygon.
- **Overlaps between farms:**
  - an overlap's percentage is the area shared by two farms divided by the area of the smaller one;
  - it is reported only when it is above the overlap threshold;
  - it is graded HIGH above 80%, and MEDIUM otherwise;
  - farms that only share an edge or a vertex don't overlap, and neither does a farm inside another's hole;
  - a farm given as a point takes part as a circle built from its declared area, approximately.
- **The result:** a farm with any of these problems is marked as not valid.
- **An optional step:** the validation is a separate module; farms uploaded directly in the deforestation analysis are not checked for overlaps, so a deforestation result does not show that they don't overlap.

The accepted geometry SHALL be explained in the farm upload section, which the validation section links to instead of repeating it.

#### Scenario: Overlap rule stated

- **WHEN** a user reads the validation section
- **THEN** it states that the overlap percentage is measured against the smaller farm, that it is reported above the deployment's overlap threshold, and that it is graded HIGH above 80%

#### Scenario: Invalid geometries listed

- **WHEN** a user reads the validation section
- **THEN** it names each geometry problem that makes a farm invalid, including a polygon with holes, and shows an example image of an overlap, a self-intersection and a polygon with too few points

#### Scenario: Accepted geometry not repeated

- **WHEN** a user reads the validation section
- **THEN** it links to the farm upload section for the accepted formats and geometries, and does not list them again

### Requirement: The upload section explains how farms come in

The farm upload section SHALL explain, in plain language:

- **The four ways to upload farms**, and when each one fits: the Excel template; a geo file with the farms' data; a geo file joined to an Excel by ID; and drawing a farm on the map.
- **Accepted formats:** the Excel template, with coordinates as WKT or GeoJSON in a cell, and geo files in GeoJSON, KML, KMZ or a Shapefile in a `.zip`.
- **Accepted geometry:**
  - polygons and MultiPolygons without holes, and points; a polygon with holes is read, but the validation marks it as a geometry error and it is not analysed;
  - coordinates are longitude and latitude in WGS84 (longitude −180 to 180, latitude −90 to 90);
  - a geo file in another coordinate system is converted to WGS84 when it is read;
  - a Shapefile without its `.prj` file is rejected;
  - lines and other geometries are rejected.
- **A point farm's area:** it is the area declared for it, in the Excel or in the geo file's attributes, and 4 ha when none is given; a point drawn on the map requires its area.

Its "More detail" SHALL list the accepted attribute names of a geo file and the size limits (20 MB per file, 200 MB uncompressed for a `.zip` or `.kmz`). The section SHALL NOT repeat the steps that each upload card already shows in the app.

#### Scenario: Choosing a way to upload

- **WHEN** a user with a Shapefile of farms and an Excel with their production data reads the upload section
- **THEN** it tells them to use the geo file joined to an Excel by ID

#### Scenario: Shapefile without .prj

- **WHEN** a user reads the upload section
- **THEN** it states that a Shapefile without its `.prj` file is rejected, because its coordinates can't be placed

#### Scenario: A point farm's area

- **WHEN** a user reads the upload section
- **THEN** it states where a point farm's area comes from in each way to upload, and that it is 4 ha when the Excel or the geo file gives none

#### Scenario: A farm with holes

- **WHEN** a user reads the upload section
- **THEN** it states that a farm with holes is read but marked as a geometry error and not analysed, and does not say that polygons with holes are accepted
