## ADDED Requirements

### Requirement: An estimated area says so

In the stage 1 results table, a point farm whose summary has `areaEstimated: true` SHALL show its area
followed by "(estimado)", for example "1 ha (estimado)". The mark SHALL have a tooltip, reachable with
the keyboard, saying that the file gave no area for the point and the area shown is the default one.
Any other farm's area SHALL read as before. Sorting by area SHALL use the same number.

#### Scenario: A point without area

- **WHEN** F05 was uploaded as a point without area and the API answered `areaEstimated: true` with
  10,000 m²
- **THEN** its Área cell reads "1 ha (estimado)", and hovering or focusing it says "El archivo no trae
  la superficie de este punto: se usa 1 ha por defecto."

#### Scenario: A point with its area

- **WHEN** a point was uploaded with 1 ha and the API answered `areaEstimated: false`
- **THEN** its Área cell reads "1 ha", without "(estimado)"
