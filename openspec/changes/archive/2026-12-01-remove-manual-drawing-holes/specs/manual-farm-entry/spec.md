## MODIFIED Requirements

### Requirement: The farm is drawn on the map

The map SHALL let the user draw either a polygon farm, vertex by vertex, or one point. A polygon farm MAY have several parts, and SHALL NOT be drawn with holes: a polygon with holes is a geometry error that is never analysed. A point farm SHALL also need its area in hectares. Once drawn, the user SHALL be able to move a vertex, delete one, and start over. A ring whose edges cross SHALL NOT be accepted. The map SHALL open centred on the selected country, and the user SHALL be able to move it to a latitude and longitude typed in. The user SHALL also be able to add a vertex to the ring being drawn, or place the point, at a latitude and longitude typed in, with "Add point"; a typed vertex SHALL follow the same rules as a clicked one. "Add" SHALL be disabled until there is a polygon with no ring left open, or a point; a ring started with "Add part" counts as left open until it is closed or discarded, even with no vertex yet.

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

- **WHEN** the user presses "Add part", marks two vertices and doesn't close the ring, or presses it and marks none
- **THEN** "Add" stays disabled until the ring is closed or discarded, or the drawing starts over

### Requirement: The modal shows how to draw

The modal's drawing toolbar SHALL have a "How to draw?" button, with an information icon. It SHALL open a larger dialog with an animation, in the user's language, recorded from the modal itself, and the steps written out in the same order. The animation SHALL show a polygon being drawn (clicks on the map, then "Close polygon") and a vertex dragged, then a second part added with "Add part". Neither the animation nor the steps SHALL show or mention holes. The animation SHALL NOT cover the map.

#### Scenario: Asking how to draw

- **WHEN** the user presses "How to draw?" in the modal
- **THEN** a dialog shows the animation large, with the steps, and closing it returns to the drawing

#### Scenario: Learning to add a hole and a part

- **WHEN** the user watches the animation
- **THEN** it shows a second part drawn beside the farm and closed with "Close polygon", and no hole is drawn

## REMOVED Requirements

### Requirement: A drawn farm can have holes and several parts

**Reason**: a polygon with holes is a geometry error that is never analysed, so the modal no longer draws holes. Several parts stay, under the requirement "A drawn farm can have several parts".

**Migration**: none; the parts rules move unchanged to the new requirement, without the hole rules.

## ADDED Requirements

### Requirement: A drawn farm can have several parts

Once the farm has a closed polygon, the drawing toolbar SHALL offer "Add part", and SHALL NOT offer "Add hole" nor "Delete hole". The new part SHALL be drawn like the first one: clicks on the map or typed vertices with "Add point", then "Close polygon".
- **Where each vertex goes, from the first one:** a vertex of a new part SHALL NOT lie on the farm. A vertex added by a click, typed with "Add point" or dragged SHALL be rejected otherwise, saying why.
- **Rules, enforced while drawing:**
  - no ring crosses itself;
  - no two rings touch or cross;
  - no part lies inside another part.
- **Edits:** every edit (a vertex added, moved, inserted or deleted, or a ring closed) SHALL be checked against all the rings. An edit that breaks a rule SHALL NOT be accepted, and the modal SHALL say which rule it broke.
- **Deleting a part:** the user SHALL be able to delete the selected vertex's whole part with "Delete part". The farm SHALL keep at least one part.
- **The row's geometry:** a GeoJSON `Polygon` with one ring when the farm has one part, and a GeoJSON `MultiPolygon` when it has several.

#### Scenario: A farm with two plots

- **WHEN** the user closes a polygon, presses "Add part", draws a second polygon away from the first and closes it
- **THEN** the farm is added as a MultiPolygon of 2 parts

#### Scenario: No hole can be drawn

- **WHEN** the user closes a polygon
- **THEN** the toolbar offers "Add part", "Delete vertex", "Delete part" and "Start over", and no "Add hole" nor "Delete hole"

#### Scenario: A new part's vertex on the farm

- **WHEN** the user presses "Add part" and types, with "Add point", coordinates inside an existing part
- **THEN** the vertex is not added, the coordinates stay typed, and a message says a part can't lie on another one

#### Scenario: Overlapping parts

- **WHEN** the user closes a part that overlaps another part
- **THEN** the part is not accepted, and a message says a part can't lie on another one

#### Scenario: Deleting a part

- **WHEN** the farm has two parts and the user selects a vertex of the second one and presses "Delete part"
- **THEN** the second part is removed and the first one stays
