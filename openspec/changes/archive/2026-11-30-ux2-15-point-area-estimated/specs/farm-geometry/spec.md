## ADDED Requirements

### Requirement: A point's summary says whether its area was estimated

`/farms/parse` SHALL answer, for each point farm, `polygon.areaEstimated`: `true` when the uploaded
row had no area (empty, `null` or 0) and the API used its default point area, `false` when the row gave
one. The field SHALL always be present in a point's summary and required in the OpenAPI document. A
polygon farm's summary SHALL NOT have it. The area and the circle SHALL be the same as before the field
existed.

#### Scenario: A point without area

- **WHEN** a point farm is parsed with an empty area
- **THEN** its summary has `area` 10000.0 (1 ha in m²) and `areaEstimated: true`

#### Scenario: A point with its area

- **WHEN** a point farm is parsed with an area of "2"
- **THEN** its summary has `area` 20000.0 and `areaEstimated: false`

#### Scenario: The contract

- **WHEN** the OpenAPI document is exported
- **THEN** `PointSummary` lists `areaEstimated` as a required boolean
