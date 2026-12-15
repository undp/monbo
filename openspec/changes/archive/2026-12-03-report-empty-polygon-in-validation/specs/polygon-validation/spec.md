## MODIFIED Requirements

### Requirement: A farm's geometry never fails the validation

A problem in a farm's geometry SHALL be reported as an inconsistency of that farm, and SHALL NOT make the request fail. A polygon with no vertices SHALL be reported as `empty_polygon`, also when it arrives with no `details` at all (`details: null`), which is how `/farms/parse` returns an empty WKT or GeoJSON geometry such as `POLYGON EMPTY`; such a farm SHALL be left out of the other checks. A polygon that is invalid SHALL be reported as `invalid_geometry` with a readable `reason`. This includes a polygon with fewer than 3 distinct vertices, a hole that is not inside its part's exterior, and parts of the same farm that overlap each other. A polygon with holes SHALL be reported as `polygon_with_holes`. Its farm SHALL be `NOT_VALID`. A farm whose `type` doesn't match its `details` (point details on a polygon, polygon details or no details on a point) SHALL still be rejected with a 400, as it is a malformed request rather than a bad geometry.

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

#### Scenario: Polygon parsed from an empty geometry

- **WHEN** a batch has a polygon farm with `details: null` (parsed from `POLYGON (EMPTY)`) and a valid farm
- **THEN** the response is 200, the empty farm has an `empty_polygon` inconsistency and is `NOT_VALID`, and the valid farm is `VALID`

#### Scenario: Point without details

- **WHEN** a point farm arrives with `details: null`
- **THEN** the response is 400
