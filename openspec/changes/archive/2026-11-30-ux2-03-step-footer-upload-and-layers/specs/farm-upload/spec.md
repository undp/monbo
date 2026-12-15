## ADDED Requirements

### Requirement: The upload page's footer shows from the empty list

Both upload pages (stage 1 and stage 2) SHALL show the flow's step footer from the moment they
open, empty list included. It SHALL count the list's polygons and points, and its button SHALL be
"Validar polígonos" on stage 1 and "Elegir capas" on stage 2. While the list is empty the button
SHALL be off and the footer SHALL say "Sube o dibuja al menos una finca."; while a source has
problems it SHALL be off and say how many sources have problems.

#### Scenario: An empty upload

- **WHEN** the user opens `/polygons-validation/upload-data` with nothing loaded
- **THEN** the footer shows "0 polígonos", "0 puntos", "Sube o dibuja al menos una finca." and a
  disabled "Validar polígonos"

#### Scenario: Stage 2's upload

- **WHEN** the user has a farm in the list on `/territorial-analysis/upload-data`
- **THEN** the footer's button reads "Elegir capas" and is on
