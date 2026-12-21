## ADDED Requirements

### Requirement: An open polygon ring is an error of its Excel row

In the Excel reader (methods 1 and 3 with coordinates), a farm whose polygon or multipolygon has a ring whose last position differs from its first, in GeoJSON or in WKT, SHALL be an error of its row that says the polygon isn't closed and that its last coordinate must equal the first. The reader SHALL NOT close the ring. A source with such an error SHALL NOT be uploadable. Coordinates that can't be read at all SHALL keep the invalid-coordinates error alone.

#### Scenario: The reported farm

- **WHEN** the page is in Spanish and row 8 of an Excel has GeoJSON Polygon coordinates with 4 positions whose last differs from the first
- **THEN** the source shows "El polígono de la fila 8 no está cerrado: la última coordenada debe ser igual a la primera." and can't be uploaded

#### Scenario: An open WKT ring

- **WHEN** a row has the WKT `POLYGON ((0 0, 1 0, 1 1, 0 1))`
- **THEN** that row has the open-polygon error

#### Scenario: A closed ring

- **WHEN** a row's polygon repeats its first position at the end
- **THEN** that row has no coordinates error
