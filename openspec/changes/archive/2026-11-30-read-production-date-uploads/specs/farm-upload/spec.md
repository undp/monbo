## MODIFIED Requirements

### Requirement: A geo file's farms read their data from fixed attribute names

Each feature of a geo file SHALL be a farm. Without an Excel joined to it, each farm's data SHALL be read from the feature's attributes. The accepted names SHALL be:
- the template's es/en headers;
- the EUDR GeoJSON names (`ProducerName`, `Area`, `ProducerCountry`);
- the names of Monbo's own GeoJSON download;
- short names for Shapefiles, whose field names have at most 10 characters (`ID`, `PRODUCTOR`, `FECHA_PROD`, `FECHA_FIN`, `CANTIDAD`, `UNIDAD`, `CULTIVO`, `AREA_HA`, `REGION`, `ASOCIACION`, `PAIS`).

The optional production end date SHALL be read from `productionDateEnd` (`FECHA_FIN` in a Shapefile). Names SHALL be matched ignoring case and surrounding spaces. In a KML or KMZ without an ID attribute, the placemark's name SHALL be the ID. An area of 0 SHALL count as missing. A `ProducerCountry` other than the selected country SHALL be rejected, as the old template's country column. The step SHALL show a help panel with the accepted names.

#### Scenario: Monbo's GeoJSON download uploaded again

- **WHEN** the user drops a GeoJSON downloaded from Monbo
- **THEN** its farms are added to the list with no edits

#### Scenario: Shapefile with short names

- **WHEN** the user drops a `.zip` with a Shapefile of polygons and one of points, with fields `PRODUCTOR`, `FECHA_PROD`, `CANTIDAD`, `UNIDAD` and `CULTIVO`
- **THEN** all its farms are added, points and polygons

#### Scenario: Geo file without the data

- **WHEN** the user drops a KMZ whose placemarks only have a name on card 2
- **THEN** the file is listed as missing data, and the list offers to attach an Excel to it

#### Scenario: Shapefile with a production range

- **WHEN** the user drops a Shapefile whose features have `FECHA_PROD` `2024-01-01` and `FECHA_FIN` `2024-06-30`
- **THEN** each farm is sent with that start and end date
