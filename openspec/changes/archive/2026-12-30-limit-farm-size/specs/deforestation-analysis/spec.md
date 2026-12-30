## ADDED Requirements

### Requirement: The analysis bounds what one request can ask for

`POST /layer_analysis/analyze` SHALL bound the work one request can demand, with the
limits of `POST /farms/parse` (see `farm-geometry`, "A parse request has an upper limit
on farms, area and vertices"), so a caller that skips the parse still cannot make one
request take most of the replica.

- A request with more than **5,000** farms SHALL be answered with 422 before any
  analysis, and the OpenAPI schema SHALL state the bound as `maxItems`.
- A farm with more than 50,000 vertices, a polygon whose geodesic area is over
  10,000 ha, or a point whose radius is over the radius the parse gives a point of
  10,000 ha (5,641.9 m), SHALL make the request fail with 400 before any raster is
  opened. A point SHALL be compared by its radius, without building its circle.
- A farm whose geometry can't be built SHALL NOT fail the request: it keeps its
  `value: null`, as today.

Within the limits, every ratio SHALL be exactly what it is today.

#### Scenario: Too many farms

- **WHEN** `POST /layer_analysis/analyze` receives 5,001 farms
- **THEN** the response is 422 and no analysis runs

#### Scenario: An oversized polygon sent straight to the analysis

- **WHEN** a request sends a valid polygon farm of 50,000 ha to `/layer_analysis/analyze`
- **THEN** the response is 400 and no raster is opened

#### Scenario: An oversized point sent straight to the analysis

- **WHEN** a request sends a point farm with a 6,000 m radius
- **THEN** the response is 400 and no raster is opened

#### Scenario: A point at the limit

- **WHEN** a point of exactly 10,000 ha, as the parse returns it, is analysed
- **THEN** it is analysed, not refused

#### Scenario: A normal analysis is unchanged

- **WHEN** the acceptance farms are analysed against their layers
- **THEN** the results match the numeric baseline and the EUDR acceptance expectations

### Requirement: The map image refuses an oversized polygon

`POST /layer_analysis/generate-image` SHALL answer 400, before drawing, when the
feature is a polygon with more than 50,000 vertices or a geodesic area over
10,000 ha. A point keeps its existing radius bound.

#### Scenario: An oversized polygon image

- **WHEN** `/layer_analysis/generate-image` receives a polygon of 50,000 ha
- **THEN** the response is 400 and no image is drawn
