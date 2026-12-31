# polygon-validation Specification

## Purpose
How `POST /polygons_validation/validate` flags overlapping farms and bad geometries before the analysis, and how polygon coordinates are read from WKT and GeoJSON.
## Requirements
### Requirement: Overlap percentage relative to the smaller farm

`POST /polygons_validation/validate` SHALL report an overlap between two farms whose polygons are both valid and whose intersection has an area. The overlap's `percentage` SHALL be the intersection's area divided by the smaller of the two farms' areas, capped at 1. An overlap SHALL be reported only when 100 × `percentage` is strictly greater than `OVERLAP_THRESHOLD_PERCENTAGE`. Its `criticality` SHALL be `HIGH` when `percentage` is strictly greater than 0.8, and `MEDIUM` otherwise. Every farm in a reported overlap SHALL be `NOT_VALID`.

#### Scenario: A farm contained in another

- **WHEN** a 1 ha farm lies entirely inside a 200 ha farm
- **THEN** an overlap is reported with `percentage` 1 and `criticality` `HIGH`, and both farms are `NOT_VALID`

#### Scenario: A farm almost contained in another

- **WHEN** 99% of a 1 ha farm lies inside a 200 ha farm
- **THEN** an overlap is reported with `percentage` 0.99 and `criticality` `HIGH`

#### Scenario: Identical farms

- **WHEN** two farms have the same polygon
- **THEN** an overlap is reported with `percentage` 1 and `criticality` `HIGH`

#### Scenario: Partial overlap between farms of equal size

- **WHEN** two 1 ha farms share 0.5 ha
- **THEN** an overlap is reported with `percentage` 0.5 and `criticality` `MEDIUM`

#### Scenario: Percentage exactly at the threshold

- **WHEN** `OVERLAP_THRESHOLD_PERCENTAGE` is 1 and two farms overlap by exactly 1% of the smaller one
- **THEN** no overlap is reported, and both farms stay `VALID` unless another inconsistency involves them

#### Scenario: Percentage exactly at the HIGH cut

- **WHEN** two farms overlap by exactly 80% of the smaller one
- **THEN** the overlap's `criticality` is `MEDIUM`

#### Scenario: Three farms overlapping each other

- **WHEN** three farms overlap pairwise above the threshold
- **THEN** one overlap is reported per pair, three in total, and all three farms are `NOT_VALID`

### Requirement: Overlaps use only the intersection's area

An overlap's `area`, `center`, `percentage` and `paths` SHALL come from the polygonal part of the two farms' intersection. Shared edges and vertices SHALL NOT make an overlap. When the intersection has no area, no overlap SHALL be reported for that pair.

#### Scenario: Farms that only share an edge

- **WHEN** two farms share an edge or a vertex and nothing else
- **THEN** no overlap is reported for them

#### Scenario: An overlap that also shares an edge

- **WHEN** two farms overlap in an area and also touch along an edge elsewhere, so their intersection is a `GeometryCollection`
- **THEN** the response is 200, and the overlap's `paths` and `area` describe only the overlapping area

#### Scenario: Tiny farms that only touch

- **WHEN** two polygons small enough that their areas round to 0 m² share an edge
- **THEN** the response is 200 and no overlap is reported for them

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

### Requirement: Polygon coordinates from WKT and GeoJSON

When parsing farms, a polygonal farm's coordinates SHALL be accepted as a Polygon or a MultiPolygon, with or without inner rings (holes), in WKT and as a GeoJSON coordinate array. The geometry type SHALL be deduced from the coordinates: the WKT keyword, or the GeoJSON array's nesting depth. The farm's `geometryType` SHALL accept `"Polygon"` and `"MultiPolygon"` for any polygonal geometry, so a user doesn't have to tell them apart. A polygonal geometry given with `geometryType` `"Point"`, or a point given as `"Polygon"` or `"MultiPolygon"`, SHALL be rejected as inconsistent. Other geometries (lines, MultiPoints, collections) SHALL be rejected. Every coordinate SHALL be a WGS84 position in degrees, longitude from −180 to 180 and latitude from −90 to 90; a farm with a coordinate outside those ranges, point or polygon, in either format, SHALL be rejected as invalid coordinates, since it has no place on the ellipsoid. The same polygon SHALL get the same parts and area in both formats.

#### Scenario: GeoJSON polygon with a hole

- **WHEN** a farm's coordinates are a GeoJSON polygon with an outer ring and one inner ring
- **THEN** the farm is accepted with one part and one hole, and its area excludes the hole

#### Scenario: WKT polygon with a hole

- **WHEN** a farm's coordinates are the same polygon as a WKT `POLYGON` with an inner ring
- **THEN** the farm gets the same part, hole and area as in GeoJSON

#### Scenario: GeoJSON polygon with a single ring

- **WHEN** a farm's coordinates are a GeoJSON polygon with only an outer ring
- **THEN** it has one part with that exterior and no holes, and the same area as the same polygon in WKT

#### Scenario: WKT MultiPolygon declared as Polygon

- **WHEN** a farm's `geometryType` is `"Polygon"` and its coordinates are a WKT `MULTIPOLYGON` of 2 polygons
- **THEN** the farm is accepted with 2 parts

#### Scenario: GeoJSON MultiPolygon declared as MultiPolygon

- **WHEN** a farm's `geometryType` is `"MultiPolygon"` and its coordinates are a GeoJSON MultiPolygon array of 2 polygons
- **THEN** the farm is accepted with 2 parts

#### Scenario: Simple polygon declared as MultiPolygon

- **WHEN** a farm's `geometryType` is `"MultiPolygon"` and its coordinates are a polygon with one ring
- **THEN** the farm is accepted with one part

#### Scenario: Point declared as polygon

- **WHEN** a farm's `geometryType` is `"Polygon"` and its coordinates are a point
- **THEN** the farm is rejected as inconsistent geometry type and coordinates

#### Scenario: Line

- **WHEN** a farm's coordinates are a WKT `LINESTRING`
- **THEN** the farm is rejected as invalid coordinates

#### Scenario: Coordinates beyond the poles

- **WHEN** a farm's coordinates are a polygon with latitudes of 95° and 96°, in WKT or GeoJSON, or a point with a longitude of 200°
- **THEN** `/farms/parse` answers 400 naming the latitude or longitude range, instead of a farm with a null area

### Requirement: Overlaps respect holes and parts

Overlaps between farms SHALL be computed on each farm's full geometry, with its holes and all its parts. A farm that lies inside another farm's hole SHALL NOT overlap it. An overlap's shape SHALL be returned as `parts`, with the same shape as a farm's (an `exterior` and `holes` per part), replacing `paths`. The web SHALL draw it with its holes.

#### Scenario: Farm inside another's hole

- **WHEN** a farm lies entirely inside the hole of another farm
- **THEN** no overlap is reported for that pair

#### Scenario: Overlap with one part of a MultiPolygon

- **WHEN** a farm overlaps one of the two parts of another farm
- **THEN** an overlap is reported between the two farms, with its `percentage` relative to the smaller farm's total area

#### Scenario: Overlap area with a hole

- **WHEN** farm A has a hole, and farm B lies inside A's exterior and covers the hole entirely
- **THEN** the overlap has one part, whose exterior is B's outline and whose hole is A's hole, and its area excludes the hole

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

A polygon ring SHALL be closed in the input: its last position SHALL equal its first. `/farms/parse` SHALL reject a farm with an open ring with the coded refusal `open_ring` and the farm's ID (see `upload-fields`, "Coded refusals of the parse route"), in WKT and in a GeoJSON coordinate array alike. The API SHALL NOT close an open ring on its own.

#### Scenario: Open WKT ring

- **WHEN** a farm `F01`'s coordinates are `POLYGON ((0 0, 1 0, 1 1, 0 1))`
- **THEN** `/farms/parse` answers 400 with the code `open_ring` and `params.farmId` `F01`

#### Scenario: Open GeoJSON ring

- **WHEN** a farm's coordinates are the GeoJSON array `[[[0, 0], [1, 0], [1, 1], [0, 1]]]`
- **THEN** `/farms/parse` answers 400 with the code `open_ring`, instead of accepting a closed polygon

#### Scenario: Open GeoJSON hole

- **WHEN** a farm's GeoJSON coordinates have a closed exterior and a hole whose last position differs from its first
- **THEN** `/farms/parse` answers 400 with the code `open_ring`

#### Scenario: Closed GeoJSON ring

- **WHEN** a farm's GeoJSON ring repeats its first position at the end
- **THEN** the farm is accepted as today

### Requirement: A point over 4 ha must be declared as a polygon

`POST /polygons_validation/validate` SHALL report a point farm whose area is over 4 ha as an inconsistency of type `point_area_over_limit` for that farm, with `data.areaHectares` (the point's area, π·radius², in hectares, rounded up to 2 decimals so a flagged point never shows 4) and `data.maxAreaHectares` (4). The area SHALL be judged from the point's radius against the radius of a 4 ha circle as the API rounds it (112.84 m), so a point declared as exactly 4 ha, or given the 4 ha default, is not reported. The farm SHALL be `NOT_VALID`. A point whose radius is at most 10,000 m SHALL still take part in the overlap check. A point whose radius is over 10,000 m SHALL get the same `point_area_over_limit` inconsistency, with its area computed the same way, without its circle being built: it SHALL be left out of the overlap and geometry checks, and the other farms of the request SHALL be validated as usual. A point radius that is not a finite number, is 0 or less, or whose area overflows SHALL make the request a 400. A polygon farm SHALL never get this inconsistency, whatever its area.

#### Scenario: A 5 ha point

- **WHEN** a point farm of 5 ha (radius 126.16 m) is validated
- **THEN** the response has a `point_area_over_limit` inconsistency for it with `areaHectares` 5 and `maxAreaHectares` 4, and the farm is `NOT_VALID`

#### Scenario: A 4 ha point

- **WHEN** a point farm declared as 4 ha (radius 112.84 m), or without an area, is validated
- **THEN** no `point_area_over_limit` inconsistency is reported for it

#### Scenario: A point past the radius cap

- **WHEN** a polygon farm and a point farm with a radius of 20,000 m are validated together
- **THEN** the point gets a `point_area_over_limit` inconsistency with `areaHectares` 125,663.71, it is `NOT_VALID`, no overlap is reported for it, and the polygon is `VALID`

#### Scenario: A point radius that can't be measured

- **WHEN** a point farm's radius is `NaN`, infinite, 0, negative or `1e200`
- **THEN** the response is 400

#### Scenario: A large polygon

- **WHEN** a polygon farm of 54 ha is validated
- **THEN** no `point_area_over_limit` inconsistency is reported for it

### Requirement: A farm's location is checked against its declared country

Each farm in the body of `POST /polygons_validation/validate` MAY carry `country`, its declared country of production as an ISO 3166-1 alpha-2 code; a value that is not two uppercase letters SHALL make the request a 422. The API SHALL ship the admin-0 boundaries of every country from Natural Earth 1:50m and SHALL compare each farm that has a `country`, a non-empty valid geometry and a code present in those boundaries against them. The response SHALL always carry `countryAlerts`, a list with at most one alert per farm:

- `outside_declared_country`, with `farmId`, `declaredCountry` and `detectedCountry`, when no part of the farm lies in the declared country. `detectedCountry` SHALL be the country holding the largest part of the farm, or `null` when no country holds any part of it.
- `crosses_border`, with `farmId`, `declaredCountry` and `otherCountries`, when part of the farm lies in the declared country and part in at least one other. `otherCountries` SHALL list those other countries, the one holding the largest part first.

Any part of the farm with an area in a country SHALL count, with no tolerance or buffer around the borders; only floating-point slivers under a millionth of the farm's area SHALL be ignored. A country alert SHALL NOT change the farm's status, SHALL NOT be reported in `inconsistencies`, and SHALL NOT change the overlap or geometry checks. A farm without `country`, with a code absent from the boundaries, with an empty or invalid geometry, or that can't be built SHALL get no country alert.

#### Scenario: A farm in Peru declared in Colombia

- **WHEN** a polygon farm entirely inside Peru is validated with `country` `CO`
- **THEN** `countryAlerts` has an `outside_declared_country` alert for it with `declaredCountry` `CO` and `detectedCountry` `PE`, and the farm is `VALID`

#### Scenario: A farm across the Ecuador–Colombia border

- **WHEN** a polygon farm with parts on both sides of the Ecuador–Colombia border, as the boundaries draw it, is validated with `country` `CO`
- **THEN** `countryAlerts` has a `crosses_border` alert for it with `declaredCountry` `CO` and `otherCountries` `["EC"]`, and the farm is `VALID`

#### Scenario: A farm inside its declared country

- **WHEN** a polygon farm inside Colombia is validated with `country` `CO`
- **THEN** `countryAlerts` has no alert for it

#### Scenario: A farm in the sea

- **WHEN** a farm that lies in no country is validated with `country` `CO`
- **THEN** it gets an `outside_declared_country` alert with `detectedCountry` `null`

#### Scenario: A point farm

- **WHEN** a point farm whose circle lies in Peru is validated with `country` `CO`
- **THEN** it gets an `outside_declared_country` alert with `detectedCountry` `PE`

#### Scenario: No declared country

- **WHEN** a farm in Peru is validated without `country`
- **THEN** `countryAlerts` is empty

#### Scenario: An invalid geometry

- **WHEN** a self-intersecting farm in Peru is validated with `country` `CO`
- **THEN** it gets its `invalid_geometry` inconsistency and no country alert, and the response is 200

#### Scenario: An alert next to an overlap

- **WHEN** two overlapping farms in Peru are validated with `country` `CO`
- **THEN** both get an `outside_declared_country` alert, the overlap is reported as usual, and both are `NOT_VALID` because of the overlap only

#### Scenario: A malformed country code

- **WHEN** a farm is validated with `country` `co`
- **THEN** the response is 422

#### Scenario: The document's test cases

- **WHEN** the regression farms (the document's F01–F10) are validated declared as `CO`
- **THEN** F08 gets `crosses_border` with `otherCountries` `["EC"]`, F09 gets `outside_declared_country` with `detectedCountry` `PE`, and F04 gets no alert

### Requirement: The validation bounds what one request can ask for

`POST /polygons_validation/validate` SHALL bound one request with the limits of
`POST /farms/parse` (see `farm-geometry`, "A parse request has an upper limit on farms,
area and vertices").

- A request with more than **5,000** farms SHALL be answered with 422 before any
  validation, and the OpenAPI schema SHALL state the bound as `maxItems`.
- A polygon farm with more than 50,000 vertices, a bounding box longer than 50 km on
  either side (as `farm-geometry` measures it) or a geodesic area over 10,000 ha SHALL
  make the request fail with 400 before the validation runs.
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

#### Scenario: A farm of two parts far apart

- **WHEN** a request sends a MultiPolygon farm of two squares of 1 ha, 80 km apart, to
  `/polygons_validation/validate`
- **THEN** the response is 400

#### Scenario: A polygon with too many vertices

- **WHEN** a request sends a polygon farm with 50,001 vertices to
  `/polygons_validation/validate`
- **THEN** the response is 400

#### Scenario: A huge point is still a finding

- **WHEN** a request sends a point farm with a 20 km radius
- **THEN** the response is 200 and the farm is reported as `point_area_over_limit`

### Requirement: The overlap check has an upper limit

`POST /polygons_validation/validate` SHALL visit each pair of farms whose bounding boxes
touch at most once, and SHALL refuse a request with more than **50,000** such pairs
with 400 and a coded refusal `too_many_overlaps` whose params carry the limit (`max`),
before measuring any overlap. The refusal SHALL use the shape `code`, `message`,
`params`, so the web can show it in the user's language. Below the limit, the overlaps
reported, their order, percentages and areas SHALL be exactly what they are today.

#### Scenario: Too many overlapping farms

- **WHEN** the farms of one request have more than 50,000 pairs whose bounding boxes
  touch
- **THEN** the response is 400 with the code `too_many_overlaps` and `max` 50000, and
  no overlap is measured

#### Scenario: A dense real grid is validated

- **WHEN** 5,000 neighbouring farms of a cadastral grid are validated
- **THEN** they are validated, with their overlaps as today

#### Scenario: The same file uploaded twice

- **WHEN** an upload contains the same 5,000 farms twice
- **THEN** they are validated, and each duplicate pair is reported as an overlap

