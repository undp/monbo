## ADDED Requirements

### Requirement: A farm with holes is flagged

`POST /polygons_validation/validate` SHALL report a `polygon_with_holes` inconsistency for every polygon farm with at least one hole in any of its parts, since TRACES rejects polygons with holes. Its `data` SHALL carry `holes`, the number of holes across all the farm's parts. Its farm SHALL be `NOT_VALID`. The farm's geometry SHALL NOT change: its holes stay in `details.parts`, are subtracted from its area and take part in the overlap check as today. A point farm and a polygon farm without holes SHALL NOT get this inconsistency.

#### Scenario: Polygon with one hole

- **WHEN** a polygon farm has one part with one hole inside its exterior
- **THEN** the response is 200, with a `polygon_with_holes` inconsistency for that farm whose `holes` is 1, and the farm is `NOT_VALID`

#### Scenario: Holes in two parts

- **WHEN** a MultiPolygon farm has two parts, with one hole in each
- **THEN** one `polygon_with_holes` inconsistency is reported for the farm, with `holes` 2

#### Scenario: Polygon without holes

- **WHEN** a polygon farm has no holes and no other problem
- **THEN** no inconsistency is reported for it and it is `VALID`

#### Scenario: A farm inside another's hole

- **WHEN** a farm lies entirely inside the hole of another farm
- **THEN** the farm with the hole gets a `polygon_with_holes` inconsistency, and no overlap is reported for the pair

### Requirement: Every ring of a polygon is closed

A polygon ring SHALL be closed in the input: its last position SHALL equal its first. `/farms/parse` SHALL reject a farm with an open ring as invalid coordinates (400 "Invalid farm coordinates: …"), in WKT and in a GeoJSON coordinate array alike. The API SHALL NOT close an open ring on its own.

#### Scenario: Open WKT ring

- **WHEN** a farm's coordinates are `POLYGON ((0 0, 1 0, 1 1, 0 1))`
- **THEN** `/farms/parse` answers 400 with an invalid coordinates message

#### Scenario: Open GeoJSON ring

- **WHEN** a farm's coordinates are the GeoJSON array `[[[0, 0], [1, 0], [1, 1], [0, 1]]]`
- **THEN** `/farms/parse` answers 400 with an invalid coordinates message that says the ring is not closed, instead of accepting a closed polygon

#### Scenario: Open GeoJSON hole

- **WHEN** a farm's GeoJSON coordinates have a closed exterior and a hole whose last position differs from its first
- **THEN** `/farms/parse` answers 400 with an invalid coordinates message

#### Scenario: Closed GeoJSON ring

- **WHEN** a farm's GeoJSON ring repeats its first position at the end
- **THEN** the farm is accepted as today

## MODIFIED Requirements

### Requirement: A farm's geometry never fails the validation

A problem in a farm's geometry SHALL be reported as an inconsistency of that farm, and SHALL NOT make the request fail. A polygon with no vertices SHALL be reported as `empty_polygon`. A polygon that is invalid SHALL be reported as `invalid_geometry` with a readable `reason`. This includes a polygon with fewer than 3 distinct vertices, a hole that is not inside its part's exterior, and parts of the same farm that overlap each other. A polygon with holes SHALL be reported as `polygon_with_holes`. Its farm SHALL be `NOT_VALID`. A farm whose `type` doesn't match its `details` SHALL still be rejected with a 400, as it is a malformed request rather than a bad geometry.

#### Scenario: Polygon with a single vertex

- **WHEN** a polygon farm has one vertex
- **THEN** the response is 200, with an `invalid_geometry` inconsistency for that farm, and the other farms are validated normally

#### Scenario: Polygon with two vertices

- **WHEN** a polygon farm has two vertices
- **THEN** it is reported as `invalid_geometry`

#### Scenario: Collinear vertices

- **WHEN** a polygon's vertices all lie on one line
- **THEN** it is reported as `invalid_geometry`

#### Scenario: Self-intersecting polygon

- **WHEN** a polygon crosses itself
- **THEN** it is reported as `invalid_geometry` with a "Self-intersection" reason, and it is left out of the overlap check

#### Scenario: Empty polygon

- **WHEN** a polygon farm has no vertices
- **THEN** it is reported as `empty_polygon`

#### Scenario: Hole outside its exterior

- **WHEN** a farm's hole lies outside its part's exterior
- **THEN** it is reported as `invalid_geometry`, and it is left out of the overlap check

#### Scenario: Parts that overlap each other

- **WHEN** two parts of the same farm overlap
- **THEN** it is reported as `invalid_geometry`, and not as an overlap between farms

#### Scenario: Valid farm with a hole and two parts

- **WHEN** a farm has two separate parts, one of them with a hole inside its exterior
- **THEN** it is reported as `polygon_with_holes` with `holes` 1, no `invalid_geometry` is reported for it, and it is `NOT_VALID`

#### Scenario: Two separate parts without holes

- **WHEN** a farm has two separate parts and no holes
- **THEN** no geometry inconsistency is reported for it
