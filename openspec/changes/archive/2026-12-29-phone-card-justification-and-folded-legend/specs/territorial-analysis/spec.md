## MODIFIED Requirements

### Requirement: On a phone the results are cards

Below 600 px wide stage 2's results SHALL be a list of cards, one per farm, each showing the farm's
ID and producer, then each analysed category with its layers, each layer with the same result the
table's cell shows, and the farm's justification section. Above the cards a summary SHALL list each
analysed layer, grouped by category, with the same result counts as the table's "Total" row, and
SHALL be hidden while a search or a filter narrows the list. The list SHALL NOT show a layer
selector nor result chips: the search is its only filter. No card SHALL show a verdict for the
farm as a whole.

The justification section SHALL close the card and say what it is for:

- **without a justification:** an outlined button as wide as the card, "Agregar justificación" /
  "Add justification", whose accessible name names the farm ("Agregar justificación al polígono
  E1-001");
- **with a justification:** the label "Justificación" / "Justification", the justification's text
  cut to two lines, and a text button "Editar" / "Edit", whose accessible name names the farm
  ("Editar justificación del polígono E1-001"). The whole text SHALL stay readable by screen
  readers.

Both buttons SHALL open the justification modal of that farm, as the table's cell does. The
table's cell SHALL NOT change.

#### Scenario: A drawn parcel on a phone

- **WHEN** stage 2's results for one farm "E1-001" and the layers GFW, TMF and MOCUPP are opened at
  375 px
- **THEN** one card shows "E1-001", its producer, "Deforestación" and each of the three layers with
  its result pill, and no element of the page ends beyond 375 px

#### Scenario: Filtering by a layer's result

- **WHEN** stage 2's results for four farms and the layers GFW and TMF are opened at 375 px in the
  list view
- **THEN** the four cards are listed, and the list shows no layer selector and no "Todas",
  flagged, ok or "Sin dato" chip

#### Scenario: Summary

- **WHEN** stage 2's results are opened at 375 px without a search
- **THEN** above the cards each layer is listed with the counts its "Total" cell shows on the table

#### Scenario: Searching hides the summary

- **WHEN** a search narrows the list at 375 px
- **THEN** the summary is hidden and the cards show the matching farms

#### Scenario: Justification from a card

- **WHEN** the user taps "Agregar justificación" on the card of E1-001, which has no justification
- **THEN** the justification modal for E1-001 opens, as from the table's cell

#### Scenario: A card with a justification shows it

- **WHEN** the card of E1-001 is shown at 375 px and E1-001 has the justification "Cultivo previo
  a 2020"
- **THEN** the card shows "Justificación", the text "Cultivo previo a 2020" and an "Editar" button,
  and pressing "Editar" opens the justification modal for E1-001

#### Scenario: The table keeps its cell

- **WHEN** stage 2's results are opened at 1280 px for a farm without a justification
- **THEN** its row shows "+ Agregar" in the "Justificación" column, as before

### Requirement: The legend folds and the farm's detail is in the side panel

The legend SHALL have a button that hides its body ("Ocultar leyenda") and shows it again
("Mostrar leyenda"), and SHALL say whether it is expanded. The legend SHALL start folded, at every
screen width: it shows only the layer's name and "Mostrar leyenda" until the user unfolds it. Its
state SHALL last while the map view stays open, also when the user picks another layer. From 600
px wide up, choosing a farm, in the list or on the map, SHALL show its detail (producer, ID, area,
crop type and the selected layer's result) in the side panel, in a section named "Detalle del
polígono", and SHALL NOT show a card over the map. "Cerrar detalle", or a click on the map away
from the farms, SHALL close the detail and show every farm again. Below 600 px the detail SHALL
follow "On a phone the map comes first and the farm's detail replaces the list". An area that could
not be computed SHALL read "—".

#### Scenario: The legend starts folded

- **WHEN** the map view opens, at 375 px or at 1280 px
- **THEN** the legend shows only the layer's name and "Mostrar leyenda", reported as not expanded,
  and neither the coverage period nor the opacity control is shown

#### Scenario: Unfolding the legend

- **WHEN** the user presses "Mostrar leyenda"
- **THEN** the legend shows the coverage period, the category, the opacity control and the imagery
  note, and its button reads "Ocultar leyenda", reported as expanded

#### Scenario: Folding the legend

- **WHEN** the legend is unfolded and the user presses "Ocultar leyenda"
- **THEN** the legend shows only the layer's name and "Mostrar leyenda", and the farm under it is
  visible

#### Scenario: A farm's detail

- **WHEN** the user clicks farm F01 on the map on a 1280 px wide screen
- **THEN** the side panel shows "Detalle del polígono" with F01's producer, ID, area, crop type and
  result, and nothing covers the map

#### Scenario: Closing the detail

- **WHEN** the detail of F01 is open on a 1280 px wide screen and the user presses "Cerrar
  detalle"
- **THEN** the detail closes and the map shows every farm of the list
