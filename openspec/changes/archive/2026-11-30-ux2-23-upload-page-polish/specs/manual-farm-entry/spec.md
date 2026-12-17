## ADDED Requirements

### Requirement: The drawing map starts on the listed farms

When the drawing modal opens to add a farm, its map SHALL be framed on the farms already in the
upload list, and on the selected country when the list has none it can draw. Editing a listed
farm SHALL still open on that farm. The other listed farms SHALL be drawn as thin light outlines
that can't be edited or clicked, so a click on them still adds a vertex or places the point. Rows
whose coordinates the browser can't read (WKT) SHALL be left out of the framing and the outlines.
The modal's coordinate input SHALL remain the way to go to a given place.

#### Scenario: Adding a farm next to the uploaded ones

- **WHEN** the list has an Excel of 5 GeoJSON polygons and the user opens the drawing modal
- **THEN** the map is framed on those 5 polygons and shows them as outlines

#### Scenario: Drawing over another farm's outline

- **WHEN** the user clicks inside a listed farm's outline while drawing
- **THEN** a vertex is added there and the listed farm is not selected

#### Scenario: An empty list

- **WHEN** the list is empty and the user opens the drawing modal
- **THEN** the map opens on the selected country
