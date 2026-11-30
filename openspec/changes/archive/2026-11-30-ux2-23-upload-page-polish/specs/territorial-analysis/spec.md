## ADDED Requirements

### Requirement: Stage 2's upload says what it is for

Stage 2's upload page (`/territorial-analysis/upload-data`), opened without loaded polygons,
SHALL read "Sube polígonos ya validados para cruzarlos con capas." under its title. With polygons
loaded it SHALL keep its current subtitle.

#### Scenario: Direct entry to stage 2

- **WHEN** the user opens stage 2 from the start page with nothing loaded
- **THEN** the upload page reads "Sube polígonos ya validados para cruzarlos con capas."
