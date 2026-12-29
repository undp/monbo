# manual-farm-entry Specification

## Purpose
How a user adds a farm without a file, on the upload step: drawing its polygon (one or several parts, without holes) or placing its point on a satellite map, filling in its data, and editing it before the upload.
## Requirements
### Requirement: A farm can be added manually

The upload step's drawing method SHALL show an area that says "Draw a polygon or mark a point on the map". **The whole area** SHALL open the drawing modal. It SHALL be one control that can be focused and opened with Enter or Space, named by its text for assistive technologies. The modal SHALL show a satellite map and the farm's fields. The fields SHALL follow the selected country's upload fields, in their order:
- **mandatory ("Datos de producción"):** producer name, always; a point's area, last; and each enabled builtin or custom field whose `required` is true (the production quantity and its unit for `production`);
- **optional ("Opcionales"):** ID, and each enabled builtin or custom field that isn't required; documents, up to 3, last, never required.

The production end date, when enabled, SHALL sit right under the start date, in the start date's section, and SHALL be filled in only for a range; it SHALL be shown only while `productionDate` is enabled. Without the country's fields (still loading or failed), production date, quantity, unit and crop type SHALL be mandatory, as in the default configuration.

A disabled field SHALL not be shown nor sent; an optional one left empty SHALL be sent as null. A production quantity without its unit SHALL mark the unit as mandatory, and an end date without a start date SHALL mark the start date as mandatory, even when those fields aren't required; neither SHALL add the farm. `region` and `association` SHALL be labelled with the country's label in the page's language. A custom field SHALL be labelled with its label in the page's language and SHALL use the control of its type: a text input for `text`, a decimal input for `number`, a date input for `date`, and a URL input for `link`. Without the country's fields (still loading or failed), the modal SHALL show the default configuration's fields.

Both production dates SHALL be date inputs, so they are unambiguous. They SHALL be sent as `yyyy-mm-dd` days, the days picked, in any browser time zone. An end date before the start date SHALL mark the end field and SHALL not add the farm. Editing a manual farm SHALL show the same days it was saved with.

The production quantity SHALL accept only digits and decimal separators. The unit SHALL be chosen from "kg", "t" and "qq", or "Otra" with a free-text unit. The crop type SHALL suggest cacao, café, palma aceitera, soya, caucho, madera and ganado, and SHALL accept any other text. Every field's label SHALL sit above the field. These structured fields belong to the drawing modal only; the Excel template and the geo files keep their free-text columns.

The modal's footer SHALL list, as the user works, what is still missing to add the farm: the drawing, and the mandatory fields left empty, by their labels. "Cerrar polígono" SHALL say, in a tooltip, the minimum number of vertices and how many the ring has.

Pressing "Add" SHALL validate the fields as the template's rows are validated, and SHALL add the farm to the upload list. A custom value SHALL be checked as the Excel reader checks it, and an invalid one SHALL mark its field: a `number` the form can't read in the page's language (see "The form reads numbers in the page language"), a `link` that isn't an `http` or `https` URL with a host, a `text` longer than 500 characters. Custom values SHALL be sent in the farm's `attributes` under their `key`, a number as a number; a farm without custom values SHALL have no `attributes`. The modal SHALL keep the entered values only until it is closed.

The modal SHALL look like the stage pages: a heading with an icon and a subtitle, the map and its tools on the left, the farm's fields in a side panel on the right (on a phone, in a second step: see "On a phone the dialog draws first and asks for the data second"), and the actions in a footer. Its buttons SHALL be in sentence case.

With the default configuration, the modal SHALL show and send exactly what it did before per-country fields.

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

- **WHEN** the country uses the default configuration and the user presses "Add" without a crop type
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

#### Scenario: A required custom field

- **WHEN** CO requires the custom text field `cert_rfa` labelled "Certificación RFA", and the user draws a farm in CO, fills the core fields and leaves it empty
- **THEN** the field is in "Datos de producción" marked mandatory, the footer lists "Certificación RFA", and "Add" marks it and doesn't add the farm

#### Scenario: A custom field filled in

- **WHEN** the user then types "RFA-123" and presses "Add"
- **THEN** the farm is added with `attributes` `{"cert_rfa": "RFA-123"}`

#### Scenario: A custom field's type

- **WHEN** CO has an optional `number` field "Árboles" and a `date` field "Fecha certificación", and the user types "abc" in "Árboles" in Spanish
- **THEN** "Fecha certificación" is a date input, and "Add" marks "Árboles" asking for a number

#### Scenario: A disabled association

- **WHEN** CO has disabled `association`
- **THEN** the modal doesn't show it, and the farm is sent without an association

#### Scenario: Required documents

- **WHEN** the user presses "Add" with no document
- **THEN** the farm is added without documents, and the footer doesn't list "Documentos"

#### Scenario: A country without production data

- **WHEN** CO disables `production`, `productionDate` and `cropType`, and the user draws a polygon, fills in the producer and presses "Add"
- **THEN** the form shows no production date, quantity, unit or crop type, and the farm is added without them

#### Scenario: Optional crop type left empty

- **WHEN** CO keeps `cropType` enabled and not required, and the user adds a farm without a crop type
- **THEN** the crop type is in "Opcionales", the farm is added, and it is sent with `cropType` null

#### Scenario: The required mark follows the field

- **WHEN** the modal shows a builtin field, such as `cropType`
- **THEN** its input is marked as required if and only if the country's `required` flag for it is true, and it is marked as required while the country's fields are not loaded and `cropType` is required in the default configuration

#### Scenario: A quantity without its unit

- **WHEN** CO keeps `production` enabled and not required, and the user types a quantity, picks no unit and presses "Add"
- **THEN** the unit is marked as mandatory and the farm is not added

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

The modal's drawing toolbar SHALL have a "How to draw?" button, with an information icon. It SHALL open a larger dialog with an animation, in the user's language, recorded from the modal itself, and the steps written out in the same order. The animation SHALL show a polygon being drawn (clicks on the map, then "Close polygon") and a vertex dragged, then a second part added with "Add part". Neither the animation nor the steps SHALL show or mention holes. The animation SHALL NOT cover the map.

#### Scenario: Asking how to draw

- **WHEN** the user presses "How to draw?" in the modal
- **THEN** a dialog shows the animation large, with the steps, and closing it returns to the drawing

#### Scenario: Learning to add a part

- **WHEN** the user watches the animation
- **THEN** it shows a second part drawn beside the farm and closed with "Close polygon", and no hole is drawn

### Requirement: Manual farms can be edited before the upload

A manual farm in the upload list SHALL be editable: opening it SHALL show the modal with its geometry, including its holes and parts, and its data, its custom fields' values included. Saving SHALL replace it in the list, keeping its custom values. It SHALL also be removable.

#### Scenario: Fixing a drawn farm

- **WHEN** the user opens a manual farm from the list, moves a vertex and saves
- **THEN** the list keeps one farm, with the new geometry

#### Scenario: Editing a farm with a hole and two parts

- **WHEN** the user opens a manual farm of two parts, one with a hole
- **THEN** the map shows both parts and the hole, and the user can edit any of their vertices

#### Scenario: Editing keeps the custom values

- **WHEN** the user opens a manual farm saved in CO with `attributes` `{"cert_rfa": "RFA-123"}`, changes its producer's name and saves
- **THEN** the form showed "RFA-123" in "Certificación RFA", and the saved farm keeps `attributes` `{"cert_rfa": "RFA-123"}`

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

### Requirement: The form reads numbers in the page language

The manual farm form SHALL read the production quantity, a point's area and each custom `number` value in the page language's format, the upload's (see `farm-upload`, "Text numbers follow the page language"): in Spanish a comma for decimals and an optional point between thousands (`1.234,5`), in English a point for decimals and an optional comma between thousands (`1,234.5`). Spaces SHALL be ignored. Any other value SHALL mark its field with a message that says how the page's language writes decimals: «Escribe los decimales con coma, por ejemplo 1200,5» / "Write decimals with a point, e.g. 1200.5". A number SHALL be sent as a JSON number. In edit mode, a stored number SHALL be shown in the page's language (`2,5` in Spanish, `2.5` in English).

#### Scenario: A decimal comma in Spanish

- **WHEN** the page is in Spanish and the user types `3,5` as a point's area
- **THEN** the farm is added with the area 3.5

#### Scenario: A decimal point in Spanish

- **WHEN** the page is in Spanish and the user types `3.5` as the production quantity
- **THEN** the field is marked with «Escribe los decimales con coma, por ejemplo 1200,5» and the farm is not added

#### Scenario: Thousands in English

- **WHEN** the page is in English and the user types `1,234.5` as the production quantity
- **THEN** the farm is added with the production quantity 1234.5

#### Scenario: Editing a listed farm

- **WHEN** the page is in Spanish and the user edits a listed point with the area 2.5
- **THEN** the area field shows `2,5`

### Requirement: The form's numbers are positive and finite

The manual farm form SHALL mark the production quantity, and a point's area, with «Debe ser un número positivo y finito» / "Must be a positive, finite number" when the value read is 0, negative or not finite, and SHALL NOT add the farm.

#### Scenario: An overflowing area

- **WHEN** the user types 400 nines as a point's area
- **THEN** the area field shows «Debe ser un número positivo y finito» and the farm is not added

#### Scenario: Zero

- **WHEN** the user types `0` as the production quantity
- **THEN** the field shows «Debe ser un número positivo y finito»

### Requirement: On a phone the drawing map is taller and the missing data is one line

Below 600 px wide the drawing map SHALL be half as tall as the screen, and never less than 300 px.
There, on the data step (see "On a phone the dialog draws first and asks for the data second"),
the dialog's footer SHALL say how many fields are still missing in one line instead of listing
them; the list SHALL stay in the footer for screen readers, and the add button's accessible
description SHALL still name every missing field. On the drawing step the footer SHALL say only
what the drawing still lacks. From 600 px up the footer SHALL list the missing fields as before.

#### Scenario: Phone

- **WHEN** the drawing dialog is opened at 375×812 for a new farm with 5 required fields empty, the
  user draws the farm and presses "Continuar"
- **THEN** the map was at least 406 px tall and the footer shows "Faltan 5 datos." in one line

#### Scenario: Screen reader

- **WHEN** the same dialog, on its data step, is read by a screen reader
- **THEN** the "Agregar" button's description names the 5 missing fields

#### Scenario: Desktop

- **WHEN** the drawing dialog is opened at 1440 px with fields missing
- **THEN** the footer lists them as "Faltan datos: …"

### Requirement: Touch screens get touch wording in the drawing dialog

On a screen without hover and with a coarse pointer, the drawing instructions, the "Cómo dibujar"
steps and the coordinates hint SHALL say "Toca" where they say "Haz clic", and SHALL explain
deleting a vertex by selecting it and pressing "Borrar vértice" instead of a right-click. Other
screens SHALL keep the current wording.

#### Scenario: Phone

- **WHEN** the drawing dialog is opened on a touch screen in polygon mode
- **THEN** the instructions start with "Toca el mapa"

#### Scenario: Mouse

- **WHEN** the drawing dialog is opened with a mouse in polygon mode
- **THEN** the instructions start with "Haz clic en el mapa"

### Requirement: A drawn farm is checked again when the fields change

A drawn farm SHALL remember the upload fields it was last checked with. When the selected country's upload fields change after it was saved (another report chosen, or another country selected), the step SHALL check it again against the new fields' mandatory data, with the rules of the manual form's mandatory fields ("A farm can be added manually"), without opening the form and without changing the farm. A drawn farm that lacks a mandatory datum SHALL get one problem per missing field, naming the field by the label the form uses (a custom field's or a configurable built-in field's own label), and saying to edit the farm. Such a farm SHALL NOT be uploadable, like a file with an error, until the user edits it and saves it or removes it. Saving it from the form SHALL clear its problems, since the form checked it against the current fields. While the new fields load, a drawn farm SHALL keep its last check and SHALL NOT hold the list as being read. A drawn farm SHALL NOT be checked against the country: it has no file with a country column.

#### Scenario: The crop type becomes mandatory

- **WHEN** the list has a farm drawn under a report where the crop type is optional, saved without a crop type, and the user chooses a report where it is mandatory
- **THEN** the drawn farm has the problem «Falta «Tipo de cultivo» en esta parcela dibujada. Edítala para completarlo.», the list can't be uploaded, and the footer counts the farm with problems

#### Scenario: Editing fixes it

- **WHEN** the user opens that drawn farm, enters a crop type and saves
- **THEN** the drawn farm has no problems and the list can be uploaded

#### Scenario: Back to a report that doesn't ask for it

- **WHEN** the user chooses again the report where the crop type is optional
- **THEN** the drawn farm has no problems

#### Scenario: A custom field of the new report

- **WHEN** a drawn farm without the custom value `cert_rfa` is listed and the user chooses a report where "Certificación RFA" is mandatory
- **THEN** the drawn farm has a problem naming "Certificación RFA"

#### Scenario: Fields still loading

- **WHEN** the user selects another country with a drawn farm listed and that country's fields haven't arrived
- **THEN** the drawn farm keeps its last check until they arrive, and is then checked against them

### Requirement: On a phone the dialog draws first and asks for the data second

Below 600 px wide the drawing dialog SHALL have two steps, and SHALL show only one at a time, under
a visible label: "Paso 1 de 2 · Dibuja" / "Step 1 of 2 · Draw" and "Paso 2 de 2 · Datos" /
"Step 2 of 2 · Details".

- **The drawing step** SHALL hold the drawing tools, the map, "Mi ubicación", the drawing tip and
  notices, and the coordinates. For a point it SHALL also hold the point's area, under the map,
  since the area sets the circle drawn on the map. Its footer SHALL have "Cancelar" and the primary
  button "Continuar", which SHALL be off until the farm is drawn and, for a point, until its area
  is filled in; the footer SHALL say what is still missing for that (the drawing, an open part, or
  the area by its label). Pressing "Continuar" with an area that isn't a positive number SHALL mark
  the area as "Add" would, and SHALL stay on the drawing step.
- **The data step** SHALL hold every other field of the farm. Its footer SHALL have "Volver al
  mapa" and the primary button "Agregar" ("Guardar" when editing), with the count of missing
  fields. If "Agregar" marks the area, the dialog SHALL go back to the drawing step.

Going back to the drawing step SHALL keep the drawing, the map's position and every value typed;
going forward again SHALL keep them too. Changing step SHALL scroll the dialog to its top and move
the focus to the new step's label. A new farm, and a listed farm whose geometry can't be edited,
SHALL open on the drawing step; a listed farm with an editable drawing SHALL open on the data step.
From 600 px up the dialog SHALL show the map and the fields together, with no steps, whatever step
was shown below 600 px.

#### Scenario: A new farm on a phone

- **WHEN** the user opens the drawing dialog at 375 px
- **THEN** it shows "Paso 1 de 2 · Dibuja", the map and "Continuar", and no farm field

#### Scenario: Continue needs the drawing

- **WHEN** the user has drawn only two vertices at 375 px
- **THEN** "Continuar" is off and the footer reads "Dibuja el polígono o ubica el punto para
  agregar la parcela."

#### Scenario: Moving to the data

- **WHEN** the user closes the polygon and presses "Continuar"
- **THEN** the dialog shows "Paso 2 de 2 · Datos", the farm's fields, "Volver al mapa" and
  "Agregar", no map, and the focus is on the step's label

#### Scenario: Going back keeps everything

- **WHEN** on the data step the user types the producer's name, presses "Volver al mapa" and then
  "Continuar"
- **THEN** the drawing is still there, the map was not loaded again, and the producer's name is
  still filled in

#### Scenario: A point's area is on the drawing step

- **WHEN** the user places a point at 375 px
- **THEN** the area field is under the map, "Continuar" is off until it is filled in, and the data
  step doesn't show the area

#### Scenario: An area that isn't a number

- **WHEN** the user places a point, types "abc" as its area and presses "Continuar"
- **THEN** the dialog stays on the drawing step and the area asks for a number

#### Scenario: Editing a listed farm

- **WHEN** the user edits, at 375 px, a listed farm whose polygon can be edited
- **THEN** the dialog opens on "Paso 2 de 2 · Datos" with the farm's values, and "Volver al mapa"
  shows its polygon

#### Scenario: Editing a farm whose geometry can't be edited

- **WHEN** the user edits, at 375 px, a listed farm whose geometry can't be edited
- **THEN** the dialog opens on "Paso 1 de 2 · Dibuja"

#### Scenario: Desktop is unchanged

- **WHEN** the drawing dialog is opened at 1440 px
- **THEN** the map and the fields are shown together, with no step label, no "Continuar" and one
  "Agregar"

