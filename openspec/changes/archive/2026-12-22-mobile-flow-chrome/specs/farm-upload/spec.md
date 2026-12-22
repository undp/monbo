## ADDED Requirements

### Requirement: On a phone the upload methods are a compact grid

Below 600 px wide the upload methods SHALL be a grid of two columns, each method showing its icon
and its title. The method's description SHALL NOT be shown there, but SHALL stay in the radio's
accessible name, visually hidden, as it is part of it today. A method's loaded count ("5 cargadas", "0 de 5 válidas") SHALL be
shown under its title instead of over its corner. From 600 px up the methods SHALL look as before.

#### Scenario: Phone

- **WHEN** the upload page is opened at 375×812 with a country selected
- **THEN** the four methods are in two rows of two, no description text is shown, and the first
  row of methods starts within the first screen

#### Scenario: The description is still announced

- **WHEN** the upload page is opened at 375 px
- **THEN** the accessible name of the radio "Plantilla Excel" still contains "Muchos polígonos o
  puntos con sus datos de producción."

#### Scenario: A loaded count on a phone

- **WHEN** an Excel with 5 farms is uploaded at 375 px
- **THEN** "5 cargadas" is shown under "Plantilla Excel" and does not overlap the icon or the title
