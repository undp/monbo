## MODIFIED Requirements

### Requirement: The results page follows the flow's layout

The stage 2 results page (`/territorial-analysis`) SHALL use the flow's page layout at the screen's
full width, so the results table can use it; the flow header's stepper keeps its own width. Its
head SHALL show "Etapa 2 de 3", the title "Resultados del análisis territorial", and how many
polygons were crossed with how many layers of the country. "Cambiar capas" and the download (Excel
or GeoJSON) SHALL be at the head's right. "Cambiar capas" SHALL open
`/territorial-analysis/layers` with the choices of the results on screen. The section's
"Ver en el mapa" SHALL switch it to the map (`?view=map`), and the map SHALL offer "Ver tabla" to
switch back. The page SHALL end with the flow's step footer: how many farms have no findings, have findings
and have no data across the analysed categories, "Cambiar capas" as its back link (as the head's
button), and "Ir al reporte", which opens `/report-generation`.

#### Scenario: The head

- **WHEN** 5 polygons were analysed with 5 layers in Colombia
- **THEN** the head reads "Resultados del análisis territorial" and "5 polígonos cruzados con 5
  capas de Colombia.", with "Cambiar capas" and the download at its right

#### Scenario: A wide screen

- **WHEN** the user opens the results on a 1920 px wide screen
- **THEN** the head, the summary cards and the table span the page's width, not 1,180 px

#### Scenario: To the map and back

- **WHEN** the user presses "Ver en el mapa" and then "Ver tabla"
- **THEN** the section shows the map with `?view=map`, and then the table again

#### Scenario: Changing layers

- **WHEN** the user presses "Cambiar capas"
- **THEN** the browser goes to `/territorial-analysis/layers` with the analysed layers ticked

#### Scenario: The footer

- **WHEN** 7 farms were analysed and 1 has no findings, 4 have findings and 2 have no data
- **THEN** the footer reads "1 sin observaciones", "4 con observaciones" and "2 sin dato", and
  "Ir al reporte" opens `/report-generation`
