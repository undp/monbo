## ADDED Requirements

### Requirement: The drawing map can go to the user's location

The drawing map SHALL have a "Mi ubicación" ("My location") button over it, at every screen size. The browser SHALL be asked for the position only when the user presses it, never when the modal opens.

- **While it searches**, the button SHALL be disabled, and a line under the map SHALL say that the position is being searched, that the browser may ask for permission, and that the position is used only to centre the map and Monbo neither receives nor stores it.
- **Once found**, the map SHALL centre on the position, framing its accuracy circle but no closer than about 300 m across. The position SHALL be marked in blue with a circle of its accuracy, different from the farm's drawing and from the other farms' outlines. The line SHALL say the accuracy, rounded up: in metres under 1 km, in kilometres from there. It SHALL also say that the mark is not part of the farm.
- **If the permission is denied**, a message SHALL say how to allow it, and that the map can be moved to the farm instead. **If there is no position** (no signal, no answer within 15 seconds, or a browser without geolocation), a message SHALL say to try again outdoors or to move the map. In both cases the map and the drawing SHALL keep working, and the button SHALL be available again.

The position SHALL only move the map. It SHALL NOT add a vertex, place the point, change the drawing nor fill in a field, and its mark and circle SHALL let clicks through to the map. It SHALL NOT be part of the saved farm, nor be sent to the API or in a usage event, nor be stored: closing the modal SHALL forget it.

#### Scenario: Standing on the farm

- **WHEN** the user presses "Mi ubicación", allows it, and the browser answers with an accuracy of 11.2 m
- **THEN** the map centres there, a blue mark with a 11.2 m circle shows, and the line reads "Estás cerca de la marca azul (precisión ± 12 m). La marca no es parte de la parcela: dibújala sobre la imagen."

#### Scenario: Nothing is asked on opening

- **WHEN** the user opens the drawing modal
- **THEN** the browser is not asked for the position

#### Scenario: A rough position

- **WHEN** the browser answers with an accuracy of 2,400 m
- **THEN** the map shows the whole circle, and the line says "± 2,4 km" in Spanish and "± 2.4 km" in English

#### Scenario: Permission denied

- **WHEN** the user presses the button and the permission is denied
- **THEN** a message says how to allow it and that the map can be moved instead, no mark shows, and a click on the map still adds a vertex

#### Scenario: No signal

- **WHEN** the browser gives no position within 15 seconds
- **THEN** a message says to try again outdoors or to move the map, and pressing the button asks again

#### Scenario: With a farm half drawn

- **WHEN** the user has marked two vertices and presses "Mi ubicación"
- **THEN** the map moves to the position and the drawing keeps its two vertices

#### Scenario: Drawing over the mark

- **WHEN** the user clicks inside the blue circle
- **THEN** a vertex is added there, as anywhere else on the map
