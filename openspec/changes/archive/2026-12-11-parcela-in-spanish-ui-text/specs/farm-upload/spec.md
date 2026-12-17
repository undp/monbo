## MODIFIED Requirements

### Requirement: The upload page's footer shows from the empty list

Both upload pages (stage 1 and stage 2) SHALL show the flow's step footer from the moment they
open, empty list included. It SHALL count the list's polygons and points, and its button SHALL be
"Validar polígonos" on stage 1 and "Elegir capas" on stage 2. While the list is empty the button
SHALL be off and the footer SHALL say "Sube o dibuja al menos una parcela."; while a source has
problems it SHALL be off and say how many sources have problems.

#### Scenario: An empty upload

- **WHEN** the user opens `/polygons-validation/upload-data` with nothing loaded
- **THEN** the footer shows "0 polígonos", "0 puntos", "Sube o dibuja al menos una parcela." and a
  disabled "Validar polígonos"

#### Scenario: Stage 2's upload

- **WHEN** the user has a farm in the list on `/territorial-analysis/upload-data`
- **THEN** the footer's button reads "Elegir capas" and is on

## ADDED Requirements

### Requirement: The Spanish interface calls the unit a "parcela"

Every Spanish interface string SHALL call the unit of analysis "parcela" (plural "parcelas"),
never "finca". The English interface SHALL keep "farm". "Polígono" and "punto" SHALL keep naming
the geometry. A test SHALL fail when a Spanish locale string says "finca" or "fincas".

#### Scenario: The manual farm form

- **WHEN** the page is in Spanish and the user opens the form to draw a farm
- **THEN** its title reads "Agregar parcela manualmente"

#### Scenario: The upload summary

- **WHEN** the page is in Spanish and the list has 3 polygons and 1 point
- **THEN** the summary reads "4 parcelas: 3 polígonos y 1 punto"

#### Scenario: The English interface

- **WHEN** the page is in English and the user opens the same form
- **THEN** its title still says "farm"
