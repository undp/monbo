## ADDED Requirements

### Requirement: The results map frames the farms

The results map SHALL open on the selected country's bounding box and SHALL fit the farms it
shows as soon as its area on the page has a width and a height, also when that area only gets
its size after the map was created. It SHALL fit them again when the set of farms it shows
changes, and SHALL NOT refit when the user pans, zooms or the page is resized afterwards.

#### Scenario: Opening the map view

- **WHEN** the user opens the map view of an analysis of 5 farms in Colombia
- **THEN** the map shows the 5 farms framed, not the continent

#### Scenario: A map laid out after it was created

- **WHEN** the map is created while its area has no height and the area gets its height later
- **THEN** the map fits the farms once the area has its height

#### Scenario: The user's zoom is kept

- **WHEN** the user zooms into one farm and the window is resized
- **THEN** the map keeps the user's zoom

### Requirement: The layer is see-through, with an opacity control

The layer's tiles SHALL be drawn at 50 % opacity when the map opens. The legend SHALL offer an
opacity control from 0 % to 100 %, named "Opacidad de la capa", that changes the tiles' opacity
without loading them again. The farms SHALL be drawn as outlines, without a fill.

#### Scenario: Default opacity

- **WHEN** the user opens the map view
- **THEN** the layer's tiles are drawn at 50 % opacity and the farms' outlines and the satellite
  image show through them

#### Scenario: Changing the opacity

- **WHEN** the user moves "Opacidad de la capa" to 80 %
- **THEN** the tiles are drawn at 80 % opacity and no tile is requested again

### Requirement: The legend folds and the farm's detail is in the side panel

The legend SHALL have a button that hides its body ("Ocultar leyenda") and shows it again
("Mostrar leyenda"), and SHALL say whether it is expanded. Choosing a farm, in the list or on the
map, SHALL show its detail (producer, ID, area, crop type and the selected layer's result) in
the side panel, in a section named "Detalle del polígono", and SHALL NOT show a card over the
map. "Cerrar detalle", or a click on the map away from the farms, SHALL close the detail and show
every farm again. An area that could not be computed SHALL read "—".

#### Scenario: Folding the legend

- **WHEN** the user presses "Ocultar leyenda"
- **THEN** the legend shows only the layer's name and "Mostrar leyenda", and the farm under it is
  visible

#### Scenario: A farm's detail

- **WHEN** the user clicks farm F01 on the map
- **THEN** the side panel shows "Detalle del polígono" with F01's producer, ID, area, crop type and
  result, and nothing covers the map

#### Scenario: Closing the detail

- **WHEN** the detail of F01 is open and the user presses "Cerrar detalle"
- **THEN** the detail closes and the map shows every farm of the list

### Requirement: The farm list names the active filter

The first row of the map's farm list SHALL be named after the active result filter, with its
count ("Con deforestación (2)"), not "Todos". While a search is active the list SHALL have no
first row, as before.

#### Scenario: Filter on flagged farms

- **WHEN** the filter "Con deforestación" is active and two farms are flagged
- **THEN** the list's first row reads "Con deforestación (2)"
