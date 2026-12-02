## ADDED Requirements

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
