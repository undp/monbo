## ADDED Requirements

### Requirement: The GeoJSON export follows the TRACES file format

Every GeoJSON export (the downloads of "Polygon validation", "Deforestation analysis" and the
report, and the report's per-farm GeoJSON link) SHALL follow the TRACES GeoJSON File Description:

- Each feature SHALL carry `ProducerName`, `ProducerCountry` and `ProductionPlace`, with that exact
  case, and `Area` under the rule of "The GeoJSON export writes each farm's area for the EUDR".
  `ProductionPlace` SHALL be the farm's ID.
- Every coordinate SHALL be rounded to 6 decimals. In every ring, a vertex equal to the one
  before it after rounding SHALL be dropped. Every ring SHALL stay closed: its last position
  equal to its first.
- The feature SHALL NOT carry the `coordinates` text property; the geometry carries the
  coordinates.
- The file SHALL be written as compact JSON, without indentation.
- When the saved file is larger than 25 MB (25,000,000 bytes), the user SHALL see a warning that
  TRACES accepts up to 25 MB per due-diligence statement, with the file's size. The file SHALL be
  saved anyway.

The geometry sent to the layer image endpoint and the Excel export's coordinates SHALL keep the
farm's full precision.

#### Scenario: TRACES properties

- **WHEN** a polygon farm with ID `F07`, producer "Luis Mora", country `CR` and 6.707488 ha is
  exported to GeoJSON
- **THEN** its feature has `"ProducerName": "Luis Mora"`, `"ProducerCountry": "CR"`,
  `"ProductionPlace": "F07"` and `"Area": 6.707488`, and no `coordinates` property

#### Scenario: Coordinates with more than 6 decimals

- **WHEN** a farm whose vertices have 10 decimals is exported to GeoJSON
- **THEN** no coordinate of its geometry has more than 6 decimals, and each is the original
  rounded to 6 decimals

#### Scenario: Two vertices that collapse when rounded

- **WHEN** a polygon has two consecutive vertices that differ only after the sixth decimal
- **THEN** its exported ring has one of them, no two consecutive positions are equal, the ring
  has at least 4 positions and its last position equals its first

#### Scenario: The vertex before the closing one collapses

- **WHEN** a polygon's last vertex before the closing position differs from the first vertex only
  after the sixth decimal
- **THEN** its exported ring has no two consecutive equal positions and is still closed

#### Scenario: Images keep full precision

- **WHEN** the layer image of a farm whose vertices have 10 decimals is requested
- **THEN** the geometry sent to the image endpoint has the 10 decimals

#### Scenario: File over 25 MB

- **WHEN** a GeoJSON export larger than 25 MB is saved
- **THEN** the file is saved and a warning says TRACES accepts up to 25 MB per due-diligence
  statement, with the file's size

#### Scenario: File within the limit

- **WHEN** a GeoJSON export of 25 MB or less is saved
- **THEN** the file is saved with no warning
