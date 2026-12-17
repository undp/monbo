## MODIFIED Requirements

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
- **Data by country:** the data required depend on the country chosen at the start, outside the "More detail" block.

Its "More detail" SHALL list the accepted attribute names of a geo file and the size limits (20 MB per file, 200 MB uncompressed for a `.zip` or `.kmz`). It SHALL also explain, in a paragraph of its own, that:

- the template and the examples of each method are made for the selected country: its columns, which of them are required (marked «OBLIGATORIO» / "MANDATORY") and any field the country added;
- a country can require region, association or documents, or turn them off, and a turned-off one is not read;
- the "Geo file" panel lists the attribute names accepted for the country, and a field the country added is read by its key or its name;
- the downloads stay off until the country's fields load, and ask to reload the page if they fail;
- a number written as text with one separator followed by exactly three digits (such as "1.200") is rejected, because it can mean 1200 or 1.2, and it should be written without a thousands separator.

The section SHALL NOT repeat the steps that each upload card already shows in the app.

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

#### Scenario: The required data depend on the country

- **WHEN** a user reads the upload section in Spanish or English with every "More detail" block closed
- **THEN** it states that the data required depend on the country, and the Spanish text of the page stays within 1,400 words

#### Scenario: More detail on the country's fields

- **WHEN** a user opens the upload section's "More detail"
- **THEN** it explains that the template, its required columns and the examples are made for the selected country, that a country can require or turn off region, association and documents and add its own fields, and that a text number such as "1.200" is rejected as ambiguous
