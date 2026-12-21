## REMOVED Requirements

### Requirement: The form reads decimals with a point or a lone comma

**Reason**: The user reverted to the page language's rule (see "The form reads numbers in the page language").

**Migration**: None: the form reads what the user types in the page's language.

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

The modal SHALL look like the stage pages: a heading with an icon and a subtitle, the map and its tools on the left, the farm's fields in a side panel on the right (under the map on a phone), and the actions in a footer. Its buttons SHALL be in sentence case.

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

## ADDED Requirements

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
