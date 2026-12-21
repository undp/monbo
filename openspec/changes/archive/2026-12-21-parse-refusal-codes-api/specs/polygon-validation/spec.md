## MODIFIED Requirements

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
