## MODIFIED Requirements

### Requirement: The map uses the layer's category

The stage 2 map view SHALL name its farm groups with the selected layer's category labels
(`flagged`, `ok`, and "Sin dato" when it has farms), classify farms with that category's rule,
and group the layer selector by category, with the category's color and icon. A layer's counter
of farms without findings SHALL show the category's icon in white on the theme's success color
(green), never on the category's color, so it doesn't read as a finding. The icon SHALL be white
wherever the counter is shown: in the layer selector, open or closed, and in the results table's
footer. A farm with no data SHALL read "Sin dato" in its group, its chip and the counters alike.
Layer tiles SHALL keep their current color.

#### Scenario: Selecting a frontier layer on the map

- **WHEN** the user selects UPRA in the map's layer selector
- **THEN** the groups read "Fuera de la frontera agrícola" and "Dentro de la frontera agrícola",
  and a farm with value `0.82` is in the first one

#### Scenario: The counter in the closed selector

- **WHEN** the user opens "Ver mapa" after viewing the results table, and the selector shows the
  chosen layer with its counter
- **THEN** the counter's category icon is white on the green, as in the table's footer
