## ADDED Requirements

### Requirement: A parse request has an upper limit on farms, area and vertices

`POST /farms/parse` SHALL refuse a request far larger than any real upload, as a safety
bound for the single API replica, not as a product rule. The limits SHALL sit well
above every acceptance and regression farm, so they never change a legitimate result.
Each refusal SHALL use the coded-refusal shape of the other parse refusals (`code`,
`message`, `params`), so the web can show it in the user's language.

- A request with more than **5,000** farms SHALL be refused with `too_many_farms`,
  whose params carry the limit (`max`), before any farm is validated or given an ID.
- A farm whose area is over **10,000 hectares** SHALL be refused with
  `area_over_limit` (`farmId`, `maxHa`). A polygon's area SHALL be its geodesic area,
  the area the parse already returns; a point's area SHALL be the area it declares,
  the area of its circle. An invalid polygon (area −1) or an empty one (area 0) SHALL
  NOT be refused by this limit: it keeps its existing outcome.
- A farm with more than **50,000** vertices, summed over every exterior ring, hole and
  part, SHALL be refused with `too_many_vertices` (`farmId`, `maxVertices`). The vertex
  limit SHALL be checked before the area limit.

#### Scenario: Too many farms

- **WHEN** `POST /farms/parse` receives 5,001 farms
- **THEN** the response is 400 with the code `too_many_farms` and `max` 5000

#### Scenario: The farm limit itself is accepted

- **WHEN** `POST /farms/parse` receives 5,000 valid farms
- **THEN** the farms are parsed

#### Scenario: A polygon over the area limit

- **WHEN** `POST /farms/parse` receives a valid polygon farm of 20,000 ha
- **THEN** the response is 400 with the code `area_over_limit`, `farmId` naming the
  farm and `maxHa` 10000

#### Scenario: A point over the area limit

- **WHEN** a point farm declares 10,001 ha
- **THEN** the response is 400 with the code `area_over_limit`

#### Scenario: A point at the area limit

- **WHEN** a point farm declares exactly 10,000 ha
- **THEN** the farm is parsed

#### Scenario: A farm with too many vertices

- **WHEN** a polygon farm arrives with 50,001 vertices in all
- **THEN** the response is 400 with the code `too_many_vertices`, `farmId` naming the
  farm and `maxVertices` 50000

#### Scenario: An oversized polygon that is also invalid

- **WHEN** a self-crossing polygon far over 10,000 ha is parsed
- **THEN** it is not refused by the area limit and comes back with area −1

#### Scenario: The real farms are unaffected

- **WHEN** the acceptance and regression farms are parsed
- **THEN** none is refused and every result is unchanged
