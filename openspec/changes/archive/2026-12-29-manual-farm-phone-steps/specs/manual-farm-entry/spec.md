## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: A farm can be added manually

The upload step's drawing method SHALL show an area that says "Draw a polygon or mark a point on the map". **The whole area** SHALL open the drawing modal. It SHALL be one control that can be focused and opened with Enter or Space, named by its text for assistive technologies. The modal SHALL show a satellite map and the farm's fields. The fields SHALL follow the selected country's upload fields, in their order:
- **mandatory ("Datos de producción"):** producer name, production date (start), production quantity, its unit and crop type, always; the production end date, right under the start date, filled in only for a range; a point's area, last; and each enabled builtin or custom field whose `required` is true;
- **optional ("Opcionales"):** ID, and each enabled builtin or custom field that isn't required; documents, up to 3, last.

A disabled field SHALL not be shown nor sent. `region` and `association` SHALL be labelled with the country's label in the page's language. A custom field SHALL be labelled with its label in the page's language and SHALL use the control of its type: a text input for `text`, a decimal input for `number`, a date input for `date`, and a URL input for `link`. Without the country's fields (still loading or failed), the modal SHALL show the default configuration's fields.

Both production dates SHALL be date inputs, so they are unambiguous. They SHALL be sent as `yyyy-mm-dd` days, the days picked, in any browser time zone. An end date before the start date SHALL mark the end field and SHALL not add the farm. Editing a manual farm SHALL show the same days it was saved with.

The production quantity SHALL accept only digits and decimal separators. The unit SHALL be chosen from "kg", "t" and "qq", or "Otra" with a free-text unit. The crop type SHALL suggest cacao, café, palma aceitera, soya, caucho, madera and ganado, and SHALL accept any other text. Every field's label SHALL sit above the field. These structured fields belong to the drawing modal only; the Excel template and the geo files keep their free-text columns.

The modal's footer SHALL list, as the user works, what is still missing to add the farm: the drawing, and the mandatory fields left empty, by their labels; a required `documents` with no document link SHALL be listed as "Documentos". "Cerrar polígono" SHALL say, in a tooltip, the minimum number of vertices and how many the ring has.

Pressing "Add" SHALL validate the fields as the template's rows are validated, and SHALL add the farm to the upload list. A custom value SHALL be checked as the Excel reader checks it, and an invalid one SHALL mark its field: a `number` the form can't read in the page's language (see "The form reads numbers in the page language"), a `link` that isn't an `http` or `https` URL with a host, a `text` longer than 500 characters. A required `documents` with no document link SHALL mark the documents and SHALL not add the farm. Custom values SHALL be sent in the farm's `attributes` under their `key`, a number as a number; a farm without custom values SHALL have no `attributes`. The modal SHALL keep the entered values only until it is closed.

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

- **WHEN** CO requires `documents` and the user presses "Add" with no document
- **THEN** the farm is not added, the documents say at least one document link is needed, and the footer lists "Documentos"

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
