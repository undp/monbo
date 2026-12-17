## MODIFIED Requirements

### Requirement: Each farm keeps its origin

`POST /farms/parse` SHALL accept an optional `origin` per farm, and SHALL return it unchanged in that farm's `FarmData`. A farm sent without one SHALL come back with `origin` null. The `origin` SHALL hold:
- the upload method: `excel`, `geoFile`, `geoFileWithExcel` or `manual`;
- the file's name, null for a manual farm. A geo file joined to an Excel SHALL name the geo file.

The web SHALL send each farm's origin. Neither the upload list nor the validation results SHALL show it as a column: in the upload list, each farm's file names its block. The API SHALL NOT store the origin or write it to the usage events. A file name longer than 255 characters SHALL be rejected with a 422, like any other body that breaks the model.

#### Scenario: The origin comes back from the parser

- **WHEN** the web sends a farm with `origin` `{"method": "geoFile", "fileName": "fincas.kml"}`
- **THEN** `/farms/parse` returns that farm with the same `origin`

#### Scenario: A client that doesn't send it

- **WHEN** a farm is sent without `origin`
- **THEN** it is parsed as before, with `origin` null

#### Scenario: The upload list

- **WHEN** the user drops `fincas.xlsx`
- **THEN** its rows sit in the block named `fincas.xlsx` and the table has no Origen column
