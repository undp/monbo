## MODIFIED Requirements

### Requirement: Upload errors are summarized

When a farms file with errors is added to the upload list, in "Polygon validation" or in "Deforestation analysis", the web SHALL open **one** error notice for that file, saying how many errors it has and naming it ("3 errores en fincas.xlsx"), in the user's language. That notice SHALL close by itself after 6 seconds, since the list shows the file's errors. The same SHALL hold when an Excel is attached to a listed geo file and the joined source has errors. A file with no errors, and a geo file whose only problem is the farms' missing data, SHALL open no notice. Reading the listed files again, after the country or its upload fields changed, SHALL open no notice. A file's non-blocking notices, such as a farm on the template's example row 3, SHALL NOT open a notice either; the list shows them with the file.

An Excel without coordinates dropped on method 1 is not listed: its error SHALL still be shown as an error notice with its message, which stays until closed.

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

- **WHEN** the user drops on method 1 an Excel whose coordinate columns are empty
- **THEN** it is not listed, and an error notice with its message stays until the user closes it

### Requirement: Upload errors name their source

When the farms of a source can't be read, or the upload is rejected, the errors SHALL say which source and which row, feature or farm they come from. The notice opened when a file is added SHALL name the file. The errors refused on the step's button SHALL still be summarized as at most 5 notices plus a count of the rest.

#### Scenario: Errors in a geo file

- **WHEN** 3 features of `fincas.geojson` carry invalid values
- **THEN** one notice reads "3 errores en fincas.geojson", and each of the 3 errors names `fincas.geojson`'s feature and its field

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

A drop zone SHALL reject a file of another kind with a message naming, by its title, the method that takes it. The Excel template SHALL be downloadable from methods 1 and 3, so the module's page no longer has a separate "download the template" step. An Excel without coordinates dropped on method 1 SHALL be rejected with a message pointing to method 3. All the methods SHALL add to the same list.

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
- **THEN** it is not added, and a message says to use method 3 with its geo file, or to fill in the coordinates

#### Scenario: Geo file and Excel on method 3

- **WHEN** the user drops a KMZ and its Excel on method 3, in any order
- **THEN** once both are there, they are added to the list as one source, joined by ID

#### Scenario: The selected method stands out

- **WHEN** the user opens the upload step
- **THEN** "Plantilla Excel" has a blue border, a blue tint and a check, and the other three methods are white with a neutral border and their usual colors
