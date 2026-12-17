## MODIFIED Requirements

### Requirement: Each way to upload has its own card

The step SHALL show the four ways to add farms side by side, as methods to choose from, in this order:
1. the Excel template with coordinates;
2. a geo file with the farms' data;
3. a geo file plus an Excel joined by ID;
4. drawing on the map.

On a phone (a page under 600 px wide) drawing on the map SHALL come first and the other three SHALL follow it in the same order: no method SHALL be hidden.

Each method SHALL show an icon, its title and when to use it. One method SHALL be selected at a time: until the user chooses one, the first one shown, which is the Excel template, or drawing on the map on a phone. A method the user chose SHALL stay selected when the page's width changes. The methods not selected SHALL look active, not disabled: a white background, a neutral border and their usual icon and text colors; the selected one SHALL have a blue border, a blue tint and a check; choosing another one SHALL NOT drop what is already listed. The methods SHALL NOT be numbered, since they are alternatives and not steps; a line under the section's title SHALL say that one is chosen and several can be used. Methods 2 and 3 SHALL name their input the same way ("geo file") and list the geo file extensions in the same order.

A method whose farms are in the list SHALL show a pill with how many it loaded. A file with any error uploads none of its farms, so the pill SHALL count as valid only the farms of the method's sources that can be uploaded: when they all can, it SHALL read "N cargadas" ("N loaded") in the success colour; when a source of that method can't be uploaded, it SHALL read "V de N válidas" ("V of N valid") in the warning colour, where N counts every listed farm of the method and V only those of its uploadable sources. The Spanish pill SHALL be feminine, after "parcela".

Under the methods, a "how to" panel SHALL show the selected method's steps (at most 3), its downloads and its own upload control:
- method 1: a drop zone for Excel files;
- method 2: a drop zone for geo files (GeoJSON, KML, KMZ, a Shapefile as a `.zip`), and the accepted field names;
- method 3: one drop zone for the geo file and one for its Excel;
- method 4: an "Open map" button that opens the drawing modal.

The "how to upload" lines SHALL be listed in order with a bullet icon and without digits, so they are not read as the flow's stages. The methods section and the list of polygons and points to upload SHALL each show an icon next to their title, and neither SHALL be numbered. An empty list SHALL say that the methods above fill it, and a filled one SHALL offer to remove everything. On stage 1, once the list has something, a bar at the bottom of the page SHALL show how many polygons and points it holds, next to the button that validates them. The design is the Etapa 1 screen of mockup v2.

A drop zone SHALL reject a file of another kind with a message naming, by its title, the method that takes it. The Excel template SHALL be downloadable from methods 1 and 3, so the module's page no longer has a separate "download the template" step. An Excel without coordinates dropped on method 1 SHALL NOT be listed; method 1 SHALL offer to use it in method 3 instead (see "An Excel without coordinates offers method 3"). All the methods SHALL add to the same list.

#### Scenario: The options read as alternatives

- **WHEN** the user opens the upload step
- **THEN** a line under the title says a method is chosen and several can be used, and the methods show their titles without numbers

#### Scenario: One method at a time

- **WHEN** the user chooses "Dibujar en el mapa" after uploading an Excel with 3 polygons
- **THEN** the panel shows the drawing steps and the "Open map" button, the Excel's 3 polygons stay listed, and "Plantilla Excel" shows "3 cargadas"

#### Scenario: A rejected file on its method

- **WHEN** the list has, from method 1, an Excel of 5 farms one of which has an error
- **THEN** "Plantilla Excel" shows "0 de 5 válidas" in the warning colour, and the list's summary reads "0 parcelas · 1 fuente con problemas"

#### Scenario: A rejected file next to a valid one

- **WHEN** the list has, from method 1, an Excel of 3 valid farms and an Excel of 5 farms with an error
- **THEN** "Plantilla Excel" shows "3 de 8 válidas" in the warning colour

#### Scenario: No digits on stage 1

- **WHEN** the user opens `/polygons-validation/upload-data`
- **THEN** the methods section and the list show an icon and a title, and the "how to" lines show bullets instead of 1, 2 and 3

#### Scenario: Excel with coordinates

- **WHEN** the user drops the Excel template with its coordinate columns filled in on method 1
- **THEN** its farms are added to the list, read exactly as today

#### Scenario: A geo file on the Excel method

- **WHEN** the user drops a KMZ on method 1
- **THEN** it is not added, and a message says geo files go in method 2 or method 3

#### Scenario: Excel without coordinates

- **WHEN** the user drops an Excel whose coordinate columns are empty on method 1
- **THEN** it is not added, and under the drop zone a line names the file and offers to use it in "Archivo geográfico + Excel"

#### Scenario: Geo file and Excel on method 3

- **WHEN** the user drops a KMZ and its Excel on method 3, in any order
- **THEN** once both are there, they are added to the list as one source, joined by ID

#### Scenario: The selected method stands out

- **WHEN** the user opens the upload step
- **THEN** "Plantilla Excel" has a blue border, a blue tint and a check, and the other three methods are white with a neutral border and their usual colors

#### Scenario: On a phone

- **WHEN** the user opens the upload step on a 390 px wide screen
- **THEN** "Dibujar en el mapa" is the first method and the selected one, the panel shows its steps and "Abrir mapa", and "Plantilla Excel", "Archivo geográfico" and "Archivo geográfico + Excel" follow it

#### Scenario: A chosen method survives a rotation

- **WHEN** the user chooses "Archivo geográfico" on a phone and turns it, so the page is 844 px wide
- **THEN** "Archivo geográfico" is still the selected method

### Requirement: The upload methods are a radio group

The line under the methods' title SHALL read "Elige cómo cargarlos. Después puedes sumar otro
método." ("Choose how to upload them. You can add another method afterwards."). The four methods
SHALL be exposed to assistive technology as a radio group named by the section's title ("¿Cómo
tienes tus polígonos o puntos?"), each method a radio button checked when it is the selected one.
Only the selected method SHALL be in the page's tab order. With the focus on a method, the right
and down arrow keys SHALL select and focus the next method, and the left and up arrow keys the
previous one, in the order the methods are shown, wrapping from the last to the first and back. Clicking a method or pressing Space on
it SHALL select it. Selecting a method SHALL NOT drop anything already listed.

#### Scenario: Assistive technology

- **WHEN** a screen reader reaches the methods with the Excel template selected
- **THEN** it announces a radio group "¿Cómo tienes tus polígonos o puntos?" with four radio
  buttons, "Plantilla Excel" checked

#### Scenario: Arrow keys

- **WHEN** the focus is on "Plantilla Excel" and the user presses the right arrow
- **THEN** "Archivo geográfico" is selected and focused, and its steps show below

#### Scenario: Wrapping around

- **WHEN** the focus is on "Plantilla Excel" and the user presses the left arrow
- **THEN** "Dibujar en el mapa" is selected and focused

#### Scenario: One tab stop

- **WHEN** the user tabs into the methods
- **THEN** the focus lands on the selected method, and the next Tab leaves the group

#### Scenario: Arrow keys on a phone

- **WHEN** the page is 390 px wide, the focus is on "Dibujar en el mapa" and the user presses the right arrow
- **THEN** "Plantilla Excel" is selected and focused
