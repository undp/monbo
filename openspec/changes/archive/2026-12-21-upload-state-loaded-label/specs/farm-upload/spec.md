## MODIFIED Requirements

### Requirement: Each way to upload has its own card

The step SHALL show the four ways to add farms side by side, as methods to choose from, in this order:
1. the Excel template with coordinates;
2. a geo file with the farms' data;
3. a geo file plus an Excel joined by ID;
4. drawing on the map.

On a phone (a page under 600 px wide) drawing on the map SHALL come first and the other three SHALL follow it in the same order: no method SHALL be hidden.

Each method SHALL show an icon, its title and when to use it. One method SHALL be selected at a time: until the user chooses one, the first one shown, which is the Excel template, or drawing on the map on a phone. A method the user chose SHALL stay selected when the page's width changes. The methods not selected SHALL look active, not disabled: a white background, a neutral border and their usual icon and text colors; the selected one SHALL have a blue border, a blue tint and a check; choosing another one SHALL NOT drop what is already listed. The methods SHALL NOT be numbered, since they are alternatives and not steps; a line under the section's title SHALL say that one is chosen and several can be used. Methods 2 and 3 SHALL name their input the same way ("geo file") and list the geo file extensions in the same order.

A method whose farms are in the list SHALL show a pill with how many it loaded. A file with any error uploads none of its farms, so the pill SHALL count as valid only the farms of the method's sources that can be uploaded: when they all can, it SHALL read "N cargadas" ("N loaded") in the success colour; when a source of that method can't be uploaded, it SHALL read "V de N sin errores" ("V of N without errors") in the warning colour, where N counts every listed farm of the method and V only those of its uploadable sources. The Spanish pill SHALL be feminine, after "parcela".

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
- **THEN** "Plantilla Excel" shows "0 de 5 sin errores" in the warning colour, and the list's summary reads "0 parcelas · 1 fuente con problemas"

#### Scenario: A rejected file next to a valid one

- **WHEN** the list has, from method 1, an Excel of 3 valid farms and an Excel of 5 farms with an error
- **THEN** "Plantilla Excel" shows "3 de 8 sin errores" in the warning colour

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

### Requirement: Rows with problems are marked in the list

Each row of the upload list SHALL show its state in the Estado column: "Cargada" ("Loaded") when its file can be uploaded; "Con error" ("Error") when it has problems of its own (see "Deleting a row drops its problems"); "Excluida" ("Excluded") when it has none but its file can't be uploaded, since a file with any error uploads none of its farms. A drawn farm SHALL be "Cargada". The Spanish states SHALL be feminine, after "parcela".

A row with problems of its own SHALL also show an icon in its ID cell: the warning icon of the file headers when the row only lacks mandatory data, and their error icon otherwise. Hovering or focusing the icon SHALL show the row's problems, the other-country message first. The icon SHALL be reachable with the keyboard and SHALL have an accessible name with the farm's name and its problems, in the user's language. The row SHALL be tinted with the warning background when it only lacks mandatory data, and with the error background otherwise. An "Excluida" row SHALL be drawn in the muted text colour, which keeps AA contrast. A row without problems of its own, a drawn farm, and a row of an Excel joined to a geo file SHALL show no icon and no tint. A deleted row's problems SHALL never be shown on another row.

#### Scenario: Excel row with malformed coordinates

- **WHEN** the user drops an Excel of 3 farms whose second farm has malformed coordinates
- **THEN** only the second farm's row shows the error icon, the error tint and "Con error", focusing the icon shows the coordinates error, and the other two rows read "Excluida" in the muted colour

#### Scenario: Feature missing data

- **WHEN** the user drops a GeoJSON whose second feature lacks the producer name
- **THEN** that row shows the warning icon and the warning tint, and its tooltip names the missing attribute

#### Scenario: After deleting a row

- **WHEN** the user deletes the second farm of that Excel
- **THEN** the other two rows read "Cargada", with no icon and no tint

#### Scenario: A valid file and a drawn farm

- **WHEN** the list has a valid Excel and a drawn farm
- **THEN** every row reads "Cargada"

#### Scenario: The loaded state doesn't claim a validation

- **WHEN** the page is in Spanish and a row's file can be uploaded
- **THEN** its state reads "Cargada" in the green of good states, never "Válida", because the polygons haven't been validated yet

### Requirement: A drop shows what it added

When the files dropped on a method's drop zone have been read and at least one of them was listed, the step SHALL do two things:

- **Summarize the drop in that method's drop zone**, under its call to action: the file's name, or "N archivos" ("N files") for several, then " · " and the farms they listed ("5 parcelas", with a check) when they can all be uploaded, or "V de N sin errores" ("V of N without errors") in the warning colour when one of them can't. Method 3 SHALL show the line under its two drop zones. The line SHALL go away when none of those files is in the list any more, and SHALL be replaced by the next drop's. It SHALL show only on the method the files were dropped on.
- **Scroll the page to the block of the first file the drop listed**, smoothly, or without animation when the user's system asks for reduced motion. The block SHALL end up below the application header, not under it.

A file that isn't listed (an Excel without coordinates on method 1) SHALL be left out of the line and SHALL NOT be scrolled to; method 1 shows it on its own line under the drop zone (see "An Excel without coordinates offers method 3"). Opening the page with a list that is already there SHALL NOT scroll it.

#### Scenario: One file

- **WHEN** the user drops `03_fincas.xlsx` with 5 valid farms on method 1
- **THEN** the drop zone reads "03_fincas.xlsx · 5 parcelas" with a check, and the page scrolls smoothly to that file's block

#### Scenario: A rejected file

- **WHEN** the dropped Excel has 5 farms, one of which has an error
- **THEN** the drop zone reads "03_fincas.xlsx · 0 de 5 sin errores" in the warning colour

#### Scenario: Several files

- **WHEN** the user drops 3 valid Excel files with 12 farms between them
- **THEN** the drop zone reads "3 archivos · 12 parcelas", and the page scrolls to the first file's block

#### Scenario: Reduced motion

- **WHEN** the user's system asks for reduced motion and a file is dropped
- **THEN** the page moves to the file's block without a smooth scroll

#### Scenario: The file is removed

- **WHEN** the user removes the file the drop zone summarizes
- **THEN** the line goes away

#### Scenario: Back on the page

- **WHEN** the user returns to the upload page with files already listed
- **THEN** the page doesn't scroll and no drop zone shows a summary

