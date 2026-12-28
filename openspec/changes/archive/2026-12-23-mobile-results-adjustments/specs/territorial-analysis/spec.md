## MODIFIED Requirements

### Requirement: On a phone the results are cards

Below 600 px wide stage 2's results SHALL be a list of cards, one per farm, each showing the farm's
ID and producer, then each analysed category with its layers, each layer with the same result the
table's cell shows, and the farm's justification control. Above the cards a summary SHALL list each
analysed layer, grouped by category, with the same result counts as the table's "Total" row, and
SHALL be hidden while a search or a filter narrows the list. The list SHALL NOT show a layer
selector nor result chips: the search is its only filter. No card SHALL show a verdict for the
farm as a whole.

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

- **WHEN** the user taps "+ Agregar" on a card
- **THEN** the justification modal for that farm opens, as from the table's cell

### Requirement: The results map is visible on a narrow screen

Below 600 px wide, the results page's map view SHALL show the map 360 px tall first, with the
layer's legend over it, and the farm list or the chosen farm's detail under it (see "On a phone
the map comes first and the farm's detail replaces the list"). From 600 px to the `md` breakpoint
(900 px), it SHALL show the map 360 px tall under the farm list, with the layer's legend over it.
From `md` up, the map SHALL fill the height beside the list, as before.

#### Scenario: A phone

- **WHEN** the user opens the map view on a 390 px wide screen
- **THEN** the map is 360 px tall above the farm list, not blank

#### Scenario: A tablet

- **WHEN** the user opens the map view on a 768 px wide screen
- **THEN** the map is 360 px tall under the farm list, as before

#### Scenario: A desktop

- **WHEN** the user opens the map view on a 1280 px wide screen
- **THEN** the map fills the height beside the 320 px farm list, as before

### Requirement: The legend folds and the farm's detail is in the side panel

The legend SHALL have a button that hides its body ("Ocultar leyenda") and shows it again
("Mostrar leyenda"), and SHALL say whether it is expanded. From 600 px wide up, choosing a farm, in
the list or on the map, SHALL show its detail (producer, ID, area, crop type and the selected
layer's result) in the side panel, in a section named "Detalle del polígono", and SHALL NOT show a
card over the map. "Cerrar detalle", or a click on the map away from the farms, SHALL close the
detail and show every farm again. Below 600 px the detail SHALL follow "On a phone the map comes
first and the farm's detail replaces the list". An area that could not be computed SHALL read "—".

#### Scenario: Folding the legend

- **WHEN** the user presses "Ocultar leyenda"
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

## ADDED Requirements

### Requirement: On a phone the map comes first and the farm's detail replaces the list

Below 600 px wide, the map view SHALL show, under the map, either the search, the result chips and
the farm list, or the chosen farm's detail, never both. Neither SHALL scroll on its own: only the
page scrolls. Choosing a farm, in the list or on the map, SHALL replace the list with the farm's
detail, and choosing it in the list SHALL scroll the page so the map's top is in view (smoothly,
unless the user asked for reduced motion). The detail SHALL be a section named "Detalle del
polígono" that shows, in this order:

1. a "Volver a la lista" button at least 44 px tall;
2. the farm's ID and its producer;
3. the selected layer's short name and its result as the same pill the results table shows;
4. the area, the crop type and the configurable fields the side panel shows, under the same rules,
   each with its label above its value and without a trailing colon.

It SHALL show only the selected layer's result. "Volver a la lista", or a click on the map away
from the farms, SHALL close the detail, show every farm of the active filter on the map and show
the list again with the same filter and search.

#### Scenario: Choosing a farm from the list

- **WHEN** at 375 px the user taps F04 in the map view's list
- **THEN** the list, the search and the chips are replaced by "Detalle del polígono" for F04, the
  page scrolls to the map, and no element of the panel scrolls on its own

#### Scenario: The detail's order

- **WHEN** at 375 px the detail of a farm flagged by GFW with 5% of its area is open
- **THEN** it reads, in order, "Volver a la lista", the farm's ID and producer, the layer's short
  name with the pill "5% del área · Con deforestación", then "Área" above the area and
  "Tipo de cultivo" above the crop type, with no label ending in ":"

#### Scenario: Back to the list

- **WHEN** at 375 px the detail of F04 is open under the flagged chip and the user taps "Volver a la
  lista"
- **THEN** the detail closes and the list shows the flagged farms again, with the flagged chip
  still chosen

#### Scenario: Tablet keeps the side panel

- **WHEN** at 768 px the user taps F04 in the list
- **THEN** the detail shows in the panel above the list, with "Cerrar detalle", as before

### Requirement: On a phone the results section's view switch comes first

Below 600 px wide, the header of "Resultado por polígono y capa" SHALL show the switch between
views ("Ver en el mapa" or "Ver tabla") first, aligned to the end, and the view's control under it
at the full width of the section: the search in the list view, the layer selector in the map view.
From 600 px up the header SHALL keep the control and the switch on one row, as before.

#### Scenario: The list view on a phone

- **WHEN** stage 2's results are opened at 375 px in the list view
- **THEN** "Ver en el mapa" shows above the search, and the search spans the section's width

#### Scenario: The map view on a phone

- **WHEN** stage 2's results are opened at 375 px in the map view
- **THEN** "Ver tabla" shows above the layer selector, and the selector spans the section's width

### Requirement: Switching between the table and the map keeps the scroll

Pressing "Ver en el mapa" or "Ver tabla" SHALL change the view without scrolling the page to its
top, and SHALL still add an entry to the browser's history.

#### Scenario: Switching to the map

- **WHEN** the user presses "Ver en el mapa"
- **THEN** the page shows the map view, keeps its scroll position, and the browser's back button
  returns to the list view
