## ADDED Requirements

### Requirement: An Excel without coordinates offers method 3

When an Excel dropped on method 1 ("Plantilla Excel") has no coordinates in any of its farms, it SHALL NOT be listed, and under method 1's drop zone, outside it, the step SHALL show one line per such file of the drop: a warning icon and "<archivo> no tiene coordenadas." ("<file> has no coordinates.") in the warning colour, followed by a button "Usarlo en «Archivo geográfico + Excel»" ("Use it in “Geo file + Excel”"). Pressing the button SHALL NOT open the file picker of the drop zone.

The button SHALL select method 3 ("Archivo geográfico + Excel"), move the keyboard focus to that method, and put the file in method 3's Excel zone:

- when method 3 has no geo file yet, the Excel SHALL wait there, and the panel SHALL say the geo file is missing, as when the Excel is dropped on that zone;
- when method 3 already has its geo file, the two files SHALL be added to the list as one source, joined by ID, as when both are dropped there;
- when method 3's Excel zone already has another Excel, the moved file SHALL take its place.

The lines SHALL belong to method 1's last drop that reached the step: the next such drop SHALL replace them, with none when that drop left no file out; pressing a line's button SHALL remove that line and keep the others; they SHALL show only while method 1 is selected, and SHALL be back when the user selects method 1 again. A file rejected by its type (a geo file on method 1) SHALL keep its existing notice and SHALL NOT get a line. A file the step stopped reading because the flow started over SHALL get neither the line nor the notice.

All texts SHALL be in `es` and `en`.

#### Scenario: One Excel without coordinates

- **WHEN** the user drops `fincas.xlsx`, whose coordinate columns are empty, on method 1
- **THEN** the list doesn't change, the page doesn't scroll, and under the drop zone a line reads "fincas.xlsx no tiene coordenadas." next to the button "Usarlo en «Archivo geográfico + Excel»"

#### Scenario: Using it in method 3

- **WHEN** the user presses that button and method 3 has no files
- **THEN** "Archivo geográfico + Excel" is selected and focused, its Excel zone shows `fincas.xlsx`, the panel reads "Falta el archivo geográfico para agregar los polígonos a la lista", and nothing is added to the list

#### Scenario: Method 3 already has its geo file

- **WHEN** the user had dropped `lotes.kmz` on method 3's geo zone, then drops `fincas.xlsx` without coordinates on method 1 and presses the button
- **THEN** `lotes.kmz` and `fincas.xlsx` are added to the list as one source, joined by ID

#### Scenario: Method 3 already has another Excel

- **WHEN** method 3's Excel zone holds `datos.xlsx` and the user presses the button for `fincas.xlsx`
- **THEN** method 3's Excel zone holds `fincas.xlsx`

#### Scenario: Two files without coordinates

- **WHEN** the user drops `a.xlsx` and `b.xlsx`, both without coordinates, on method 1, presses the button of `b.xlsx`, and then selects "Plantilla Excel" again
- **THEN** method 3 got `b.xlsx`, and method 1 shows only the line of `a.xlsx`

#### Scenario: The next drop

- **WHEN** a line for `fincas.xlsx` is shown and the user drops a valid Excel on method 1
- **THEN** the line goes away and the drop zone summarizes the new file

#### Scenario: Another method and back

- **WHEN** a line for `fincas.xlsx` is shown and the user selects "Archivo geográfico" and then "Plantilla Excel"
- **THEN** the line isn't shown on "Archivo geográfico" and is shown again on "Plantilla Excel"

#### Scenario: In English

- **WHEN** the page is in English and the user drops `farms.xlsx` without coordinates on method 1
- **THEN** the line reads "farms.xlsx has no coordinates." with the button "Use it in “Geo file + Excel”", and the notice reads "farms.xlsx has no coordinates"

## MODIFIED Requirements

### Requirement: Upload errors are summarized

When a farms file with errors is added to the upload list, in "Polygon validation" or in "Deforestation analysis", the web SHALL open **one** error notice for that file, saying how many errors it has and naming it ("3 errores en fincas.xlsx"), in the user's language. That notice SHALL close by itself after 6 seconds, since the list shows the file's errors. The same SHALL hold when an Excel is attached to a listed geo file and the joined source has errors. A file with no errors, and a geo file whose only problem is the farms' missing data, SHALL open no notice. Reading the listed files again, after the country or its upload fields changed, SHALL open no notice. A file's non-blocking notices, such as a farm on the template's example row 3, SHALL NOT open a notice either; the list shows them with the file.

An Excel without coordinates dropped on method 1 is not listed: it SHALL open one short error notice that names it ("fincas.xlsx no tiene coordenadas", "fincas.xlsx has no coordinates") and closes by itself after 6 seconds, since method 1's drop zone shows the file next to it with the way to method 3 (see "An Excel without coordinates offers method 3").

When the user presses the step's button and the upload is refused, for example for an ID in two sources, the web SHALL show at most 5 error notices, one per error in order, plus one notice saying how many other errors there are. The upload SHALL still stop on any error, as today.

#### Scenario: Few errors

- **WHEN** the user drops an Excel `fincas.xlsx` with 3 rows with errors
- **THEN** one error notice reads "3 errores en fincas.xlsx", it closes by itself after 6 seconds, and no other notice opens

#### Scenario: Many errors

- **WHEN** the uploaded file has 1000 rows missing mandatory data
- **THEN** one notice reads "1000 errores en <file>", and the page stays responsive

#### Scenario: A file without errors

- **WHEN** the user drops an Excel whose farms are all valid
- **THEN** no notice opens

#### Scenario: The country changes

- **WHEN** the list has a GeoJSON whose farms are in Colombia and the user picks Costa Rica in the header
- **THEN** the file is read again, can't be uploaded, and no notice opens

#### Scenario: A farm on the example row

- **WHEN** the user drops an Excel with a farm on row 3 and a valid farm on row 4
- **THEN** no notice opens, and the source keeps the message that row 3 isn't read

#### Scenario: An Excel without coordinates on method 1

- **WHEN** the user drops on method 1 an Excel `fincas.xlsx` whose coordinate columns are empty
- **THEN** it is not listed, one error notice reads "fincas.xlsx no tiene coordenadas" and closes by itself after 6 seconds, and no other notice opens

### Requirement: Each way to upload has its own card

The step SHALL show the four ways to add farms side by side, as methods to choose from, in this order:
1. the Excel template with coordinates;
2. a geo file with the farms' data;
3. a geo file plus an Excel joined by ID;
4. drawing on the map.

Each method SHALL show an icon, its title and when to use it. One method SHALL be selected at a time, the Excel template first. The methods not selected SHALL look active, not disabled: a white background, a neutral border and their usual icon and text colors; the selected one SHALL have a blue border, a blue tint and a check; choosing another one SHALL NOT drop what is already listed. The methods SHALL NOT be numbered, since they are alternatives and not steps; a line under the section's title SHALL say that one is chosen and several can be used. Methods 2 and 3 SHALL name their input the same way ("geo file") and list the geo file extensions in the same order.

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

### Requirement: Deleting a row drops its problems

The problems found in one row of a file SHALL belong to that row: an Excel row's validation errors, a geo file feature's problems when its farms are read from its attributes, and a row that declares a country other than the selected one. Deleting the row SHALL drop its problems. A file's problems SHALL be its whole-file problems plus the problems of its rows still in the list. When none is left, the file SHALL stop being marked, SHALL leave the count of sources with problems, and SHALL be uploadable.

A geo file's missing data SHALL count only its features still in the list.

A row's problems SHALL stay dropped when the file is read again, for example after the country changes.

Whole-file problems SHALL stay until the file is removed or fixed: a geo file the API rejected, and a geo file whose joined Excel was rejected or didn't match it. An Excel without coordinates on method 1 is not listed, so it has no problems in the list.

#### Scenario: Deleting the row with invalid coordinates

- **WHEN** the user drops an Excel of 3 farms whose row 5 has malformed coordinates, and deletes that row from the list
- **THEN** the Excel's block no longer shows the error or "Ver errores", the summary has no source with problems, and the step's button is enabled for the other 2 farms

#### Scenario: Deleting a row without problems

- **WHEN** the user deletes a valid row of that Excel instead
- **THEN** the Excel is still marked with the error of row 5

#### Scenario: Deleting the features missing data

- **WHEN** the user drops a GeoJSON of 3 features where only feature 2 lacks the producer name, and deletes that feature's row
- **THEN** the GeoJSON is no longer marked as missing data, "Attach Excel" is no longer offered, and its 2 farms can be uploaded

#### Scenario: Deleting the farms of another country

- **WHEN** Colombia is selected and the user drops an Excel whose country column says Peru in one row, and deletes that row
- **THEN** the other-country error leaves the list and the remaining farms can be uploaded

#### Scenario: A deleted row's problem doesn't come back

- **WHEN** the user deletes the row with invalid coordinates and then picks another country in the header
- **THEN** the Excel is read again against the new country and the deleted row's error doesn't come back

### Requirement: The Excel reader follows the country's fields

The Excel reader of methods 1 and 3 SHALL take the selected country's upload fields:

- a header SHALL be recognized by the fixed Spanish and English names of the core and builtin columns, by their legacy names (the Spanish "coordenadas finca" of the coordinates column, printed by the templates before "Coordenadas parcela"), by the country's current Spanish and English labels of `region` and `association`, and by a custom field's `key` or its Spanish and English labels, ignoring case, surrounding spaces and repeated inner spaces; a fixed or legacy name SHALL win over a label;
- the required columns SHALL be producer, crop type, production quantity and unit, and production date; the three coordinate columns in method 1 and the ID in method 3; plus each builtin or custom field whose `required` is true, and for `documents` at least one document link;
- a custom field's values SHALL go to the row's `attributes` under its `key`, and SHALL be left out when empty; a row without custom values SHALL have no `attributes`;
- a column of a disabled field, or of no known field, SHALL be ignored;
- the header row SHALL be read over the whole width of the sheet.

A required column missing from the file SHALL be one error of the file that names the column in the page's language, as the current template prints it, and asks to download the updated template; it SHALL NOT also be reported on each row. An Excel without any coordinates on method 1 SHALL instead be left out of the list with the offer to use it in method 3 (see "An Excel without coordinates offers method 3"), not with a missing column per row.

A custom value SHALL be checked as `POST /farms/parse` checks it, and each problem SHALL be an error of its row that names the field's label and the row: a required field left empty; a `number` that is neither a number cell nor text in the page locale's number format; a `date` that isn't `dd/mm/aaaa` or `aaaa-mm-dd` or doesn't exist; a `link` that isn't an `http` or `https` URL with a host; a `text` longer than 500 characters once trimmed, or any value longer than 2048. A date cell SHALL be sent as `yyyy-mm-dd`, and a number cell of a `text` or `link` field as its text.

With the default configuration, a file SHALL be read exactly as before per-country fields.

#### Scenario: Today's Excel with the default configuration

- **WHEN** EC has no `fields.json` and the user drops an Excel filled from the default Spanish template (`src/test/fixtures/upload-templates/`)
- **THEN** its farms are read with the same values and errors as before, and none has `attributes`

#### Scenario: An Excel from a template before "Coordenadas parcela"

- **WHEN** the user drops an Excel whose coordinates column's header is "Coordenadas finca"
- **THEN** that column is read as the farm's coordinates, and the file uploads exactly as one with "Coordenadas parcela"

#### Scenario: A row without coordinates

- **WHEN** the page is in Spanish and row 5 of an Excel on method 1 leaves the coordinates cell empty
- **THEN** that row's error names the column "coordenadas parcela", not "coordenadas finca"

#### Scenario: A required custom field left empty

- **WHEN** CO requires the custom field `rfa` labelled "Certificación RFA", and row 5 of an Excel has that column empty
- **THEN** the source shows an error naming "Certificación RFA" and row 5, and can't be uploaded

#### Scenario: A custom field filled in

- **WHEN** the same Excel has "RFA-123" in that column on every row
- **THEN** each farm has `attributes` `{"rfa": "RFA-123"}` and the file can be uploaded

#### Scenario: A renamed label

- **WHEN** CO labels `association` "Cooperativa" and the Excel's header is "COOPERATIVA "
- **THEN** that column is read as the association

#### Scenario: A template downloaded before a rename

- **WHEN** CO labels `association` "Cooperativa" and the Excel's header is still "Asociación"
- **THEN** that column is read as the association

#### Scenario: More than 27 columns

- **WHEN** the Excel has the 19 default columns and 10 custom fields' columns
- **THEN** the values of the custom field in column AC reach `attributes`

#### Scenario: A missing required column

- **WHEN** CO requires `rfa` and the Excel has no column for it
- **THEN** the source has one error saying the "Certificación RFA" column is missing and to download the updated template, and no row repeats it

#### Scenario: A disabled field's column

- **WHEN** CO disables `region` and the Excel has a "Región" column
- **THEN** its farms have no region

#### Scenario: A custom number in the wrong format

- **WHEN** CO has the number field `peso`, the page is in English and a row has the text "1.234,5" in it
- **THEN** that row has an error naming the field and the row

### Requirement: A drop shows what it added

When the files dropped on a method's drop zone have been read and at least one of them was listed, the step SHALL do two things:

- **Summarize the drop in that method's drop zone**, under its call to action: the file's name, or "N archivos" ("N files") for several, then " · " and the farms they listed ("5 parcelas", with a check) when they can all be uploaded, or "V de N válidas" ("V of N valid") in the warning colour when one of them can't. Method 3 SHALL show the line under its two drop zones. The line SHALL go away when none of those files is in the list any more, and SHALL be replaced by the next drop's. It SHALL show only on the method the files were dropped on.
- **Scroll the page to the block of the first file the drop listed**, smoothly, or without animation when the user's system asks for reduced motion. The block SHALL end up below the application header, not under it.

A file that isn't listed (an Excel without coordinates on method 1) SHALL be left out of the line and SHALL NOT be scrolled to; method 1 shows it on its own line under the drop zone (see "An Excel without coordinates offers method 3"). Opening the page with a list that is already there SHALL NOT scroll it.

#### Scenario: One file

- **WHEN** the user drops `03_fincas.xlsx` with 5 valid farms on method 1
- **THEN** the drop zone reads "03_fincas.xlsx · 5 parcelas" with a check, and the page scrolls smoothly to that file's block

#### Scenario: A rejected file

- **WHEN** the dropped Excel has 5 farms, one of which has an error
- **THEN** the drop zone reads "03_fincas.xlsx · 0 de 5 válidas" in the warning colour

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
