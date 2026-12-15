## ADDED Requirements

### Requirement: The upload step is on the type scale

The upload step of stages 1 and 2 and the manual drawing modal SHALL use only the six sizes of the
type scale. A method card's description and its "selected" badge SHALL be 12 px, the drawing toolbar's
buttons 14 px, and the small uppercase labels over a group of controls 12 px.

#### Scenario: Method cards

- **WHEN** the user opens `/polygons-validation/upload-data`
- **THEN** each method card's title is 14 px, and its description and "selected" badge 12 px

#### Scenario: The drawing modal

- **WHEN** the user opens "Dibujar en el mapa"
- **THEN** the toolbar's buttons are 14 px and the coordinate list's part headings 12 px
