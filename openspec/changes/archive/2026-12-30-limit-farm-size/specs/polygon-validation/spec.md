## ADDED Requirements

### Requirement: The validation bounds what one request can ask for

`POST /polygons_validation/validate` SHALL bound one request with the limits of
`POST /farms/parse` (see `farm-geometry`, "A parse request has an upper limit on farms,
area and vertices").

- A request with more than **5,000** farms SHALL be answered with 422 before any
  validation, and the OpenAPI schema SHALL state the bound as `maxItems`.
- A polygon farm with more than 50,000 vertices or a geodesic area over 10,000 ha
  SHALL make the request fail with 400 before the validation runs.
- A point farm SHALL keep today's handling: a radius over 10 km is reported as
  `point_area_over_limit` without building its circle, and the request succeeds.

Within the limits, every overlap, inconsistency and country alert SHALL be exactly what
it is today.

#### Scenario: Too many farms

- **WHEN** `POST /polygons_validation/validate` receives 5,001 farms
- **THEN** the response is 422 and no validation runs

#### Scenario: An oversized polygon

- **WHEN** a request sends a valid polygon farm of 50,000 ha to
  `/polygons_validation/validate`
- **THEN** the response is 400

#### Scenario: A huge point is still a finding

- **WHEN** a request sends a point farm with a 20 km radius
- **THEN** the response is 200 and the farm is reported as `point_area_over_limit`
