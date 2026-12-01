# manual-farm-entry Specification

## Purpose
How a user adds a farm without a file, on the upload step: drawing its polygon (with holes and several parts) or placing its point on a satellite map, filling in its data, and editing it before the upload.
## Requirements
### Requirement: A farm can be added manually

The upload step's drawing method SHALL show an area that says "Draw a polygon or mark a point on the map". **The whole area** SHALL open the drawing modal. It SHALL be one control that can be focused and opened with Enter or Space, named by its text for assistive technologies. The modal SHALL show a satellite map and the farm's fields. The fields are those of the template:
- **mandatory:** producer name, production date (start), production quantity, its unit and crop type;
- **optional:** production end date, right under the start date, filled in only for a range; ID, region, association, and up to 3 documents.

Both dates SHALL be date inputs, so they are unambiguous. They SHALL be sent as `yyyy-mm-dd` days, the days picked, in any browser time zone. An end date before the start date SHALL mark the end field and SHALL not add the farm. Editing a manual farm SHALL show the same days it was saved with.

The production quantity SHALL accept only digits and decimal separators. The unit SHALL be chosen from "kg", "t" and "qq", or "Otra" with a free-text unit. The crop type SHALL suggest cacao, café, palma aceitera, soya, caucho, madera and ganado, and SHALL accept any other text. Every field's label SHALL sit above the field. These structured fields belong to the drawing modal only; the Excel template and the geo files keep their free-text columns.

The modal's footer SHALL list, as the user works, what is still missing to add the farm: the drawing, and the mandatory fields left empty. "Cerrar polígono" SHALL say, in a tooltip, the minimum number of vertices and how many the ring has.

Pressing "Add" SHALL validate the fields as the template's rows are validated, and SHALL add the farm to the upload list. The modal SHALL keep the entered values only until it is closed.

The modal SHALL look like the stage pages: a heading with an icon and a subtitle, the map and its tools on the left, the farm's fields in a side panel on the right (under the map on a phone), and the actions in a footer. Its buttons SHALL be in sentence case.

#### Scenario: Opening the map from anywhere in the area

- **WHEN** the user clicks the area's background image, away from its text
- **THEN** the drawing modal opens

#### Scenario: Opening the map with the keyboard

- **WHEN** the user tabs to the drawing area and presses Enter
- **THEN** the drawing modal opens

#### Scenario: Adding a drawn farm

- **WHEN** the user draws a polygon, fills in the mandatory fields and presses "Add"
- **THEN** the modal closes and the farm appears in the upload list

#### Scenario: Missing data

- **WHEN** the user presses "Add" without a crop type
- **THEN** the farm is not added, and the field is marked as mandatory

#### Scenario: What is missing, as the user types

- **WHEN** the user has drawn the farm and filled only the producer's name
- **THEN** the footer reads "Faltan datos: Fecha producción (inicio), Cantidad producción, Unidad cantidad producción, Tipo de cultivo.", and filling the date removes it from the list

#### Scenario: A unit outside the list

- **WHEN** the user picks "Otra" and types "sacos"
- **THEN** the farm is added with the unit "sacos"

#### Scenario: Closing a ring too early

- **WHEN** the ring being drawn has 2 vertices and the user points at "Cerrar polígono"
- **THEN** a tooltip reads "Un polígono necesita al menos 3 vértices (2 de 3)"

#### Scenario: The modal matches the stage pages

- **WHEN** the user opens the modal on a 1440 px wide screen
- **THEN** the map and its tools are on the left, the farm's fields are in a side panel on the right, and "Add" is in the footer

#### Scenario: A production range

- **WHEN** the user picks 2024-01-01 as the start date and 2024-06-30 as the end date and presses "Add"
- **THEN** the farm is added with `productionDate` `2024-01-01` and `productionDateEnd` `2024-06-30`

#### Scenario: End before start

- **WHEN** the user picks 2024-06-30 as the start date and 2024-01-01 as the end date and presses "Add"
- **THEN** the farm is not added, and the end field says it must not be before the start date

#### Scenario: Editing keeps the days

- **WHEN** the user edits, in `America/Bogota`, a manual farm saved with the range 2024-01-01 to 2024-06-30
- **THEN** the form shows 2024-01-01 and 2024-06-30

### Requirement: The farm is drawn on the map

The map SHALL let the user draw either a polygon farm, vertex by vertex, or one point. A polygon farm MAY have holes and several parts. A point farm SHALL also need its area in hectares. Once drawn, the user SHALL be able to move a vertex, delete one, and start over. A ring whose edges cross SHALL NOT be accepted. The map SHALL open centred on the selected country, and the user SHALL be able to move it to a latitude and longitude typed in. The user SHALL also be able to add a vertex to the ring being drawn, or place the point, at a latitude and longitude typed in, with "Add point"; a typed vertex SHALL follow the same rules as a clicked one. "Add" SHALL be disabled until there is a polygon with no ring left open, or a point; a ring started with "Add hole" or "Add part" counts as left open until it is closed or discarded, even with no vertex yet.

#### Scenario: A point farm

- **WHEN** the user places a point and enters 2.5 ha
- **THEN** the farm is added as a point with that area

#### Scenario: Going to the farm's coordinates

- **WHEN** the user types a latitude and longitude
- **THEN** the map moves there, so the farm can be drawn over the satellite image

#### Scenario: A vertex at known coordinates

- **WHEN** the user types a latitude and longitude and presses "Add point" while drawing a ring
- **THEN** a vertex is added there, the map moves to it, and the fields empty for the next one

#### Scenario: Crossing edges

- **WHEN** the user draws a vertex that makes a ring's edges cross
- **THEN** the vertex is not accepted

#### Scenario: A ring left open

- **WHEN** the user presses "Add hole", marks two vertices and doesn't close the ring, or presses it and marks none
- **THEN** "Add" stays disabled until the ring is closed or discarded, or the drawing starts over

### Requirement: The modal lists the drawing's coordinates

Below the map, the modal SHALL list the latitude and longitude of the farm's vertices, or of the point's centre, and SHALL update the list as the drawing changes. The vertices SHALL be grouped by ring ("Part 1", "Part 1 · Hole 1", "Part 2"…) and numbered within each ring, with the ring being drawn last. Choosing a vertex of a closed ring in the list SHALL select it on the map, as a click on the vertex does.

#### Scenario: Reading the vertices

- **WHEN** the user clicks on the map to add a vertex, or drags one
- **THEN** the list shows that vertex's latitude and longitude, under its ring

#### Scenario: Selecting a vertex from the list

- **WHEN** the polygon is closed and the user chooses its second vertex in the list
- **THEN** the vertex is selected on the map, and "Delete vertex" deletes it

#### Scenario: A farm with a hole and two parts

- **WHEN** the farm has two parts and the first one has a hole
- **THEN** the list shows three groups: "Part 1", "Part 1 · Hole 1" and "Part 2"

### Requirement: The modal shows how to draw

The modal's drawing toolbar SHALL have a "How to draw?" button, with an information icon. It SHALL open a larger dialog with an animation, in the user's language, recorded from the modal itself, and the steps written out in the same order. The animation SHALL show a polygon being drawn (clicks on the map, then "Close polygon") and a vertex dragged, then a hole added inside it with "Add hole", and a second part added with "Add part". The animation SHALL NOT cover the map.

#### Scenario: Asking how to draw

- **WHEN** the user presses "How to draw?" in the modal
- **THEN** a dialog shows the animation large, with the steps, and closing it returns to the drawing

#### Scenario: Learning to add a hole and a part

- **WHEN** the user watches the animation
- **THEN** it shows a hole drawn inside the farm and left empty, and a second part drawn beside it, each closed with "Close polygon"

### Requirement: Manual farms can be edited before the upload

A manual farm in the upload list SHALL be editable: opening it SHALL show the modal with its geometry, including its holes and parts, and its data. Saving SHALL replace it in the list. It SHALL also be removable.

#### Scenario: Fixing a drawn farm

- **WHEN** the user opens a manual farm from the list, moves a vertex and saves
- **THEN** the list keeps one farm, with the new geometry

#### Scenario: Editing a farm with a hole and two parts

- **WHEN** the user opens a manual farm of two parts, one with a hole
- **THEN** the map shows both parts and the hole, and the user can edit any of their vertices

### Requirement: A drawn farm can have holes and several parts

Once the farm has a closed polygon, the drawing toolbar SHALL offer "Add part" and "Add hole". The new ring SHALL be drawn like the first one: clicks on the map or typed vertices with "Add point", then "Close polygon".
- **Assignment:** a hole SHALL belong to the part that contains it. A part SHALL lie outside the other parts, or inside another part's hole.
- **Where each vertex goes, from the first one:** a vertex of a hole being drawn SHALL lie on the farm (inside a part, and not in one of its holes). A vertex of a new part SHALL NOT lie on the farm; inside a hole is allowed. A vertex added by a click, typed with "Add point" or dragged SHALL be rejected otherwise, saying why.
- **Rules, enforced while drawing:**
  - no ring crosses itself;
  - no two rings touch or cross;
  - every hole lies inside its part's exterior and outside that part's other holes;
  - no part lies inside another part, except inside one of its holes.
- **Edits:** every edit (a vertex added, moved, inserted or deleted, or a ring closed) SHALL be checked against all the rings. An edit that breaks a rule SHALL NOT be accepted, and the modal SHALL say which rule it broke.
- **Deleting a ring:** the user SHALL be able to delete the selected vertex's whole ring: a hole, or a part with its holes. The farm SHALL keep at least one part.
- **The row's geometry:** a GeoJSON `Polygon` whose rings are the exterior and its holes when the farm has one part, and a GeoJSON `MultiPolygon` when it has several.

#### Scenario: A farm with two plots

- **WHEN** the user closes a polygon, presses "Add part", draws a second polygon away from the first and closes it
- **THEN** the farm is added as a MultiPolygon of 2 parts

#### Scenario: A farm that leaves out an area

- **WHEN** the user closes a polygon, presses "Add hole" and draws a ring inside it
- **THEN** the farm is added as a Polygon with that hole, and the map shows the hole empty

#### Scenario: A hole that touches the border

- **WHEN** the user closes a hole whose edge touches or crosses its part's border
- **THEN** the hole is not accepted, and a message says it must lie inside the farm without touching its border

#### Scenario: A hole's first vertex off the farm

- **WHEN** the user presses "Add hole" and clicks outside every part
- **THEN** the vertex is not added, and a message says the hole must lie inside a part of the farm

#### Scenario: A new part's vertex on the farm

- **WHEN** the user presses "Add part" and types, with "Add point", coordinates inside an existing part
- **THEN** the vertex is not added, the coordinates stay typed, and a message says a part can't lie on another one, though it can lie inside a hole

#### Scenario: Overlapping parts

- **WHEN** the user closes a part that overlaps another part
- **THEN** the part is not accepted, and a message says a part can't lie on another one, though it can lie inside a hole

#### Scenario: A plot inside a hole

- **WHEN** the user draws a part inside another part's hole, without touching it
- **THEN** the part is accepted

#### Scenario: An exterior vertex dragged over a hole

- **WHEN** the user drags a part's vertex so that its border crosses one of its holes
- **THEN** the vertex goes back to where it was, and a message says the borders can't touch or cross

#### Scenario: Deleting a hole

- **WHEN** the user selects a vertex of a hole and presses "Delete hole"
- **THEN** the hole is removed and the part stays

### Requirement: A point's circle previews 4 ha until it has an area

While the user places a point in the drawing modal and its area field is empty or not a positive number, the map SHALL draw the point's circle for 4 ha (a radius of 112.84 m), the area the API assumes for a point without one. Once the field has a positive area, the circle SHALL be drawn for that area. The area SHALL still be mandatory to add a point farm.

#### Scenario: A point without an area yet

- **WHEN** the user places a point and hasn't typed its area
- **THEN** the map draws a circle of 112.84 m around it

#### Scenario: A point with its area

- **WHEN** the user then types 2,5 in the area field
- **THEN** the circle's radius becomes 89.21 m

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

