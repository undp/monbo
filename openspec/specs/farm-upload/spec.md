# farm-upload Specification

## Purpose
How farms are uploaded in "Polygon validation" and "Deforestation analysis". There is one card per way to add them: the Excel template, a geo file with the data, a geo file joined to an Excel by ID, and drawing on the map. They feed one list, which the user reviews and sends. The specification also covers how the upload's problems are reported, so that they stay readable and say what to do.
## Requirements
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

### Requirement: The upload is a list of farms from several sources

The upload step of "Polygon validation" and "Deforestation analysis" SHALL build one list of farms from any mix of sources: Excel files, geo files (each one with or without an Excel joined to it), and farms added manually.

The list SHALL show **one block per file**, in the order the files were added, and one block "Dibujo" ("Drawing") with the farms added manually, after the files, in the order they were drawn. A block SHALL hold the file's header (see "The list summarizes what will be uploaded"), its errors panel when open, and a table with **one row per farm** of that block. The columns SHALL be ID, Productor, Cultivo, Producción (with its unit), Tipo (polygon or point) and Estado (see "Rows with problems are marked in the list"); Cultivo and Producción SHALL be shown only when at least one farm of the list has a value for them, and a farm without one SHALL show "—"; the upload list SHALL NOT have an Origen column, since the block names the file. Each table SHALL be named after its block ("Parcelas de <archivo>", or "Parcelas dibujadas"). A farm without an ID SHALL show "—". The area SHALL NOT be shown before the validation, since the API computes it. Every row SHALL have a delete button. A manual farm's row SHALL also have its edit button. A long table SHALL scroll inside its block, so the step's button stays reachable, and from 100 rows on only the rows in view SHALL be in the page.

Deleting a row SHALL remove only that farm. Removing a file from its block SHALL remove all its rows. A row deleted from a file SHALL stay deleted when the file is read again, for example after the country changes. A file left with no rows SHALL leave the list.

The processing SHALL start only when the user presses the step's button: all the listed farms are then sent together, in list order, as one upload. The button SHALL be disabled while the list is empty.

A file's farms are checked against the country selected when it is read. If the user changes the country while the list has files, the step SHALL read them again against the new country, so a file with farms in another country stops being uploadable. A file is also read with the selected country's upload fields: after a country change, the step SHALL wait for the new country's fields and read the files again with them, and the list SHALL count as being read, so it can't be sent, until then. If the fields can't be loaded, the files SHALL be read with the core rules only. Manual farms SHALL NOT be read again against the country, but SHALL be checked again against the new fields' mandatory data (`manual-farm-entry`, "A drawn farm is checked again when the fields change"). A source the user edits while the files are being read again SHALL keep the edit, for example an Excel detached, a manual farm saved or removed, or a row deleted. An edited file SHALL still be checked against the new country before the list can be uploaded.

#### Scenario: A file and two drawn farms

- **WHEN** the user drops a KMZ of 12 farms and adds 2 farms manually
- **THEN** the list shows the KMZ's block with its 12 rows and the "Dibujo" block with 2 rows, no row shows an Origen, and pressing the button validates the 14 farms together

#### Scenario: Dropping a file doesn't start the processing

- **WHEN** the user drops the Excel template
- **THEN** its block appears with one row per farm and nothing is sent until the user presses the button

#### Scenario: Deleting one farm of an Excel

- **WHEN** the user deletes the row of farm F2 from an Excel of 5 farms
- **THEN** the list keeps the other 4 farms of that Excel, and pressing the button sends those 4

#### Scenario: A deleted row stays deleted after the country changes

- **WHEN** the user deletes a row of a geo file and then picks another country in the header
- **THEN** the file is read again against the new country and the deleted row doesn't come back

#### Scenario: Deleting the last row of a file

- **WHEN** the user deletes the only row left of an Excel
- **THEN** the Excel leaves the list, along with its block

#### Scenario: Removing a source

- **WHEN** the user removes a file from its block
- **THEN** all its rows leave the list, and the other sources stay

#### Scenario: A long file

- **WHEN** the user drops an Excel of 2000 farms
- **THEN** its table has fewer than 100 rows in the page and still tells screen readers it has 2001 rows with its header

#### Scenario: Duplicate IDs across sources

- **WHEN** two sources contain a farm with the same ID
- **THEN** the upload is rejected with an error naming the ID and both sources

#### Scenario: The country changes after a file is listed

- **WHEN** the user drops a GeoJSON whose farms declare Colombia while Colombia is selected, then picks Costa Rica in the header
- **THEN** the file is listed with the other-country error and the button is disabled, until the user removes it or goes back to Colombia

#### Scenario: The country changes while a file is being read

- **WHEN** the user drops that GeoJSON, or attaches an Excel to a geo file, and picks Costa Rica before the read finishes
- **THEN** the source is listed checked against Costa Rica, with the other-country error

#### Scenario: An Excel removed while the files are being read again

- **WHEN** the user picks Costa Rica with a Colombian geo file and its Excel listed, and removes the Excel while the list is being read again
- **THEN** the geo file stays without its Excel, checked against Costa Rica, and a manual farm saved meanwhile keeps its new data

#### Scenario: The new country requires another field

- **WHEN** an Excel without a "Certificación RFA" column is listed for EC, and the user picks CO, whose fields require the custom field `rfa` labelled "Certificación RFA"
- **THEN** the button stays disabled until CO's fields arrive, and then the Excel is listed with an error saying the "Certificación RFA" column is missing

#### Scenario: A list without production data

- **WHEN** the country disables `production` and `cropType` and the user loads an Excel
- **THEN** the block's table has the columns ID, Productor, Tipo and Estado only

### Requirement: Each way to upload has its own card

The step SHALL show the four ways to add farms side by side, as methods to choose from, in this order:
1. the Excel template with coordinates;
2. a geo file with the farms' data;
3. a geo file plus an Excel joined by ID;
4. drawing on the map.

On a phone (a page under 600 px wide) drawing on the map SHALL come first and the other three SHALL follow it in the same order: no method SHALL be hidden.

Each method SHALL show an icon, its title and when to use it. One method SHALL be selected at a time: until the user chooses one, the first one shown, which is the Excel template, or drawing on the map on a phone. A method the user chose SHALL stay selected when the page's width changes. The methods not selected SHALL look active, not disabled: a white background, a neutral border and their usual icon and text colors; the selected one SHALL have a blue border, a blue tint and a check; choosing another one SHALL NOT drop what is already listed. The methods SHALL NOT be numbered, since they are alternatives and not steps; a line under the section's title SHALL say that one is chosen and several can be used. Methods 2 and 3 SHALL name their input the same way ("geo file") and list the geo file extensions in the same order.

A method whose farms are in the list SHALL show a pill with how many it loaded. A file with any error uploads none of its farms, so the pill SHALL count as valid only the farms of the method's sources that can be uploaded: when they all can, it SHALL read "N cargadas" ("N loaded") in the success colour; when a source of that method can't be uploaded, it SHALL read "V de N cargadas" ("V of N loaded") in the warning colour, where N counts every listed farm of the method and V only those of its uploadable sources. The Spanish pill SHALL be feminine, after "parcela".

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
- **THEN** "Plantilla Excel" shows "0 de 5 cargadas" in the warning colour, and the list's summary reads "0 parcelas · 1 fuente con problemas"

#### Scenario: A rejected file next to a valid one

- **WHEN** the list has, from method 1, an Excel of 3 valid farms and an Excel of 5 farms with an error
- **THEN** "Plantilla Excel" shows "3 de 8 cargadas" in the warning colour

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

### Requirement: Option 3 has its own Excel template

Card 3 SHALL offer a template for the production Excel (es and en) without the coordinate columns, where the ID column is mandatory. It SHALL keep the main template's other columns and headers, so the same reader takes it. It SHALL be generated from the selected country's fields like method 1's template.

#### Scenario: Downloading the option 3 template

- **WHEN** the user downloads the template from card 3
- **THEN** its headers are the main template's without "Formato coordenadas", "Tipo geometría" and "Coordenadas parcela", and its ID column is marked mandatory

#### Scenario: Option 3 template of a configured country

- **WHEN** CO's fields include a required custom field and the user downloads the template from card 3
- **THEN** it has that field's column marked mandatory, no coordinate columns, and its ID column marked mandatory

### Requirement: Each card has example files

Cards 1 to 3 SHALL offer example files that upload without errors under the selected country's fields, in the user's language:
- card 1: the country's template filled in, with coordinates, generated in the browser (see "The Excel examples are generated from the country's fields");
- card 2: a GeoJSON generated in the browser, and a zipped Shapefile only when it uploads under the country's fields (see "Card 2's examples follow the country's fields"), both with the accepted attribute names;
- card 3: a KML whose placemark names are the IDs, and its Excel, the country's option 3 template filled in, generated in the browser.

No card SHALL offer an example that doesn't upload under the selected country's fields. The example farms SHALL NOT carry a producer country, so they upload whatever country is selected.

#### Scenario: Uploading the option 3 examples

- **WHEN** the user downloads both card 3 examples and drops them on card 3
- **THEN** their farms are added to the list without errors

#### Scenario: Card 1's example in a configured country

- **WHEN** CO requires the custom field `rfa` and the user downloads card 1's example and drops it on card 1
- **THEN** its five farms are added to the list without errors, each with a value for `rfa`

#### Scenario: Card 2 in a country whose required fields the Shapefile lacks

- **WHEN** CO requires the custom field `rfa`
- **THEN** card 2 offers the GeoJSON example and no Shapefile example

### Requirement: The list summarizes what will be uploaded

Above the list, the step SHALL say how many farms will be uploaded, how many are polygons and how many points, and how many sources have problems. The count SHALL leave out deleted rows and the farms of sources that can't be uploaded. Each file's block SHALL start with a header that SHALL contain:
- the file's name and either its farms' count or its first problem;
- "Ver errores (N)" ("Show errors (N)"), when the file has at least one problem, which opens and closes the file's errors panel in its block and never opens a notice; while open it reads "Ocultar errores" ("Hide errors") and the button says it is expanded;
- the file's non-blocking notices, each on its own line in the warning colour (for example a farm on the template's example row 3);
- "Attach Excel" or "Remove Excel", when the file is a geo file;
- "Remove file".

The errors panel SHALL list one line per problem of the file, with the message the list already uses, which names the row or feature and, when the reader knows them, the column, the value and how to fix it. The file's own problems SHALL come first, then its rows' problems in row order. The panel SHALL show at most 100 lines, then one line saying how many more problems there are. The panel SHALL start closed.

A file's rows SHALL stay visible while it has problems. The step's button SHALL stay disabled until no file has problems, as today.

#### Scenario: Summary

- **WHEN** the list has an Excel of 5 polygons, a Shapefile of 4 polygons and 1 point, and a KMZ missing data
- **THEN** the summary reads "10 farms: 9 polygons and 1 point · 1 source with problems"

#### Scenario: A geo file missing data

- **WHEN** the user drops a KMZ whose 12 placemarks only have a name
- **THEN** the KMZ's block header names it and its missing data, and offers "Ver errores" with its number of problems, "Attach Excel" and "Remove file"

#### Scenario: Deleted rows leave the count

- **WHEN** the list has an Excel of 5 polygons and the user deletes 2 of its rows
- **THEN** the summary reads "3 farms: 3 polygons and 0 points"

#### Scenario: Opening the errors

- **WHEN** an Excel `fincas.xlsx` has errors on rows 4, 6 and 9 and the user presses "Ver errores (3)"
- **THEN** its block shows a panel with 3 lines, row 4's first, the button reads "Ocultar errores", and no notice opens; pressing it again closes the panel

#### Scenario: Many errors

- **WHEN** a file has 150 problems and the user opens its errors
- **THEN** the panel shows 100 lines and "Y 50 problemas más"

#### Scenario: A farm on the example row

- **WHEN** the user drops an Excel with a farm on row 3 and a valid farm on row 4
- **THEN** its block says, in the warning colour, that row 3 is the example and isn't read

### Requirement: Messages say what to do

A source's problem SHALL say what the user can do about it, not only what is wrong:
- **a geo file missing data:** the missing fields and how many features miss them, and that the Excel can be attached with their IDs (option 3), or the attributes added to the file. When at most 3 features miss data, the message SHALL also name each of them, by its position and its ID when it has one, as the feature errors name them;
- **IDs that don't match between a geo file and its Excel:** how many, and that each feature's ID (or a KML placemark's name) must be its row's ID;
- **an ID in two sources:** to remove or fix one of them;
- **a required column the Excel lacks:** which column, followed by a "Descargar plantilla" ("Download template") link that downloads the selected country's generated template (the template without coordinates for an Excel joined to a geo file), wherever the problem is shown: the file's header and its errors panel. The message SHALL NOT send the user to another step.

#### Scenario: A KMZ from Google Earth on card 2

- **WHEN** the user drops on card 2 a KMZ whose 12 placemarks only have a name
- **THEN** the list says that producer name, production date, quantity, unit and crop type are missing in 12 features, and offers to attach the Excel with their IDs

#### Scenario: One feature missing data is named

- **WHEN** the page is in Spanish, CO requires `certificac`, and only the third feature of a GeoJSON, with ID `QA-G-103`, lacks it
- **THEN** the notice reads "Faltan datos en 1 elemento (certificación rfa): elemento 3 (ID QA-G-103). Adjunta el Excel de producción con su ID, o agrega esos atributos al archivo."

#### Scenario: More than 3 features missing data

- **WHEN** 4 features lack the crop type
- **THEN** the notice says that the crop type is missing in 4 features and names none of them

#### Scenario: A missing column

- **WHEN** CO requires "Certificación RFA" and the user drops on method 1 an Excel without that column
- **THEN** the Excel's block reads "Falta la columna obligatoria «Certificación RFA»." followed by "Descargar plantilla", and pressing it saves CO's template without leaving the page

#### Scenario: A missing column in the Excel joined to a geo file

- **WHEN** the Excel joined to a KMZ lacks a required column
- **THEN** its "Descargar plantilla" saves the template without coordinates

### Requirement: A geo file's farms read their data from fixed attribute names

Each feature of a geo file SHALL be a farm. Without an Excel joined to it, each farm's data SHALL be read from the feature's attributes, following the selected country's upload fields. The accepted names of the core and builtin data SHALL be:
- the template's es/en headers;
- the EUDR GeoJSON names (`ProducerName`, `Area`, `ProducerCountry`);
- the names of Monbo's own GeoJSON download;
- short names for Shapefiles, whose field names have at most 10 characters (`ID`, `PRODUCTOR`, `FECHA_PROD`, `FECHA_FIN`, `CANTIDAD`, `UNIDAD`, `CULTIVO`, `AREA_HA`, `REGION`, `ASOCIACION`, `PAIS`, and `DOC1_NOM`, `DOC1_URL`, `DOC2_NOM`, `DOC2_URL`, `DOC3_NOM`, `DOC3_URL` for up to 3 documents);
- for `region` and `association`, also the country's current Spanish and English labels.

An enabled custom field SHALL be read from the attribute named as its `key` or as its Spanish or English label. Names SHALL be matched ignoring case, surrounding spaces and repeated inner spaces. A fixed name SHALL win over a label or a custom key: an attribute named as a fixed name SHALL never be read as a custom field. When several accepted names of the same data are present, the first one with a value SHALL win.

The mandatory data SHALL be the producer name, plus each builtin or custom field whose `required` is true (`productionDate`, `productionDateEnd`, the quantity and the unit of `production`, `cropType`, `region`, `association`, a custom field). A production quantity without its unit SHALL lack the unit, and a production end date without a start date SHALL lack the production date, even when those fields aren't required. A disabled builtin field SHALL not be read nor required, and a disabled custom field SHALL be ignored. A feature that lacks mandatory data SHALL name the missing attribute; a custom value SHALL be checked as the Excel reader checks it (see "The Excel reader follows the country's fields"), and an invalid one SHALL be an error of its feature that names the field's label and the value. A custom field's value SHALL go to the farm's `attributes` under its `key`; a farm without custom values SHALL have no `attributes`. A number written in a geo file as plain decimals (`1200.5`) SHALL be read as that number in any page language.

The optional production end date SHALL be read from `productionDateEnd` (`FECHA_FIN` in a Shapefile). In a KML or KMZ without an ID attribute, the placemark's name SHALL be the ID. An area of 0 SHALL count as missing. A `ProducerCountry` other than the selected country SHALL be rejected, as the old template's country column. The step SHALL show a help panel with the accepted names of the selected country's fields: each enabled field with its name in the page's language, its GeoJSON / KML / KMZ name and its Shapefile name, the mandatory ones marked; a disabled builtin field SHALL not be listed. Without the country's fields (still loading or failed), the core and builtin data SHALL be read and required as with the default configuration (producer name, production date, production quantity and unit, and crop type mandatory).

With the default configuration, a geo file SHALL be read exactly as before per-country fields.

#### Scenario: Monbo's GeoJSON download uploaded again

- **WHEN** the user drops a GeoJSON downloaded from Monbo
- **THEN** its farms are added to the list with no edits

#### Scenario: Shapefile with short names

- **WHEN** the user drops a `.zip` with a Shapefile of polygons and one of points, with fields `PRODUCTOR`, `FECHA_PROD`, `CANTIDAD`, `UNIDAD` and `CULTIVO`
- **THEN** all its farms are added, points and polygons

#### Scenario: Geo file without the data

- **WHEN** the user drops a KMZ whose placemarks only have a name on card 2
- **THEN** the file is listed as missing data, and the list offers to attach an Excel to it

#### Scenario: Shapefile with a production range

- **WHEN** the user drops a Shapefile whose features have `FECHA_PROD` `2024-01-01` and `FECHA_FIN` `2024-06-30`
- **THEN** each farm is sent with that start and end date

#### Scenario: A custom field in a GeoJSON

- **WHEN** CO has the custom field `cert_rfa` labelled "Certificación RFA", and the user drops a GeoJSON whose features have the property `cert_rfa` `RFA-123`
- **THEN** each farm has `attributes` `{"cert_rfa": "RFA-123"}`

#### Scenario: A custom field in a Shapefile

- **WHEN** the user drops, for CO, a Shapefile whose features have the field `CERT_RFA` `RFA-123`
- **THEN** each farm has `attributes` `{"cert_rfa": "RFA-123"}`

#### Scenario: A required custom field missing

- **WHEN** CO requires `cert_rfa` and the user drops a KMZ whose second placemark lacks it
- **THEN** that row shows the warning icon, its tooltip names the missing attribute `cert_rfa`, and the file says that certificación rfa is missing in 1 feature

#### Scenario: An invalid custom value

- **WHEN** CO has the `link` custom field `informe` and a feature has `informe` `javascript:alert(1)`
- **THEN** that row shows the error icon, naming the field and the value

#### Scenario: A fixed name wins

- **WHEN** CO has a custom field whose key is `cultivo`, and a Shapefile's features have `CULTIVO` `Café`
- **THEN** each farm's crop type is `Café`, and the custom field gets no value

#### Scenario: A disabled region

- **WHEN** CO has disabled `region` and a GeoJSON's features have `region` `Cauca`
- **THEN** the farms are sent without a region, and the help panel doesn't list it

#### Scenario: Documents in a geo file

- **WHEN** a GeoJSON's first feature has `documentUrl1` `https://example.org/a.pdf` while the second has no document
- **THEN** the first farm has that document, and the second is read without documents and without a missing attribute

#### Scenario: A country without production data

- **WHEN** CO disables `production`, `productionDate` and `cropType`, and the user drops a Shapefile whose features only have `PRODUCTOR`
- **THEN** all its farms are added without missing data, and the help panel lists neither `FECHA_PROD`, `CANTIDAD`, `UNIDAD` nor `CULTIVO`

#### Scenario: The help panel follows the country

- **WHEN** CO requires `cert_rfa` and the user opens the help panel of card 2 in Spanish
- **THEN** it lists "Certificación RFA *" with `cert_rfa` and `CERT_RFA`

### Requirement: An Excel can be joined to a geo file by ID

For a listed geo file, the step SHALL offer a second drop zone to attach the production Excel (the option 3 template, or the main one with its coordinate cells empty). With an Excel attached, each farm's geometry SHALL come from the geo file, and its data from the Excel row with the same ID, compared as trimmed text (`1` and `"1"` match). The Excel's ID column SHALL then be mandatory. The geo file's country attribute, under any of the names option 2 accepts, SHALL be checked against the selected country as in option 2. These SHALL be errors:
- an Excel row with coordinates: the Excel SHALL be rejected, since it wouldn't be clear whether the farms are placed by the geo file or by the Excel, and the message SHALL say to use the option 3 template or delete the coordinates, or to upload the Excel alone in the Excel template card if its coordinates are the right ones;
- a feature without an ID;
- duplicate IDs on either side;
- an Excel row without a feature;
- a feature without an Excel row.

#### Scenario: KMZ from Google Earth with its Excel

- **WHEN** the user drops a KMZ whose placemark names are the farm IDs, and attaches the production Excel
- **THEN** every farm is listed with the KMZ's geometry and the Excel's data

#### Scenario: An Excel with coordinates

- **WHEN** the user joins to a KMZ an Excel whose rows have their coordinates filled in
- **THEN** the Excel is rejected with a message saying the farms are placed by the geo file, and the KMZ stays listed so another Excel can be attached

#### Scenario: An ID that doesn't match

- **WHEN** the Excel has a row F-050 and the KMZ a placemark F-005
- **THEN** both are reported: the row without a polygon, and the polygon without a row

#### Scenario: A Shapefile's PAIS names another country

- **WHEN** a Shapefile whose features carry `PAIS = CO` is joined to its Excel while Costa Rica is selected
- **THEN** the source is rejected with the other-country error, as a GeoJSON with `ProducerCountry = CO` would be

### Requirement: Upload errors name their source

When the farms of a source can't be read, or the upload is rejected, the errors SHALL say which source and which row, feature or farm they come from. The notice opened when a file is added SHALL name the file. The errors refused on the step's button SHALL still be summarized as at most 5 notices plus a count of the rest.

#### Scenario: Errors in a geo file

- **WHEN** 3 features of `fincas.geojson` carry invalid values
- **THEN** one notice reads "3 errores en fincas.geojson", and each of the 3 errors names `fincas.geojson`'s feature and its field

### Requirement: Each farm keeps its origin

`POST /farms/parse` SHALL accept an optional `origin` per farm, and SHALL return it unchanged in that farm's `FarmData`. A farm sent without one SHALL come back with `origin` null. The `origin` SHALL hold:
- the upload method: `excel`, `geoFile`, `geoFileWithExcel` or `manual`;
- the file's name, null for a manual farm. A geo file joined to an Excel SHALL name the geo file.

The web SHALL send each farm's origin. Neither the upload list nor the validation results SHALL show it as a column: in the upload list, each farm's file names its block. The API SHALL NOT store the origin or write it to the usage events. A file name longer than 255 characters SHALL be rejected with a 422, like any other body that breaks the model.

#### Scenario: The origin comes back from the parser

- **WHEN** the web sends a farm with `origin` `{"method": "geoFile", "fileName": "fincas.kml"}`
- **THEN** `/farms/parse` returns that farm with the same `origin`

#### Scenario: A client that doesn't send it

- **WHEN** a farm is sent without `origin`
- **THEN** it is parsed as before, with `origin` null

#### Scenario: The upload list

- **WHEN** the user drops `fincas.xlsx`
- **THEN** its rows sit in the block named `fincas.xlsx` and the table has no Origen column

### Requirement: The flow's upload list is kept across its stages

The upload list SHALL belong to the flow, not to a stage: `/polygons-validation/upload-data` and
`/territorial-analysis/upload-data` SHALL show and edit the same list, kept in the flow's browser
state. It SHALL hold its sources, the deleted rows and the manual farms. Going to another page or
stage and back SHALL show the same list. Nothing about it SHALL be stored on the server. A refresh
or starting over SHALL clear it.

Neither upload page SHALL parse or validate the list on entry: stage 1 validates it only when the
user presses "Validar", and stage 2 parses it only when the user presses "Continuar".

#### Scenario: Back from the results

- **WHEN** the user validates an Excel and a drawn farm, then opens the upload page from "Agregar
  más polígonos"
- **THEN** the list shows the Excel's farms and the drawn farm, and no validation runs until the
  user presses the button

#### Scenario: Farms uploaded on stage 2

- **WHEN** the user uploads a file on the stage 2 upload page, presses "Continuar", and then opens
  the stage 1 upload page
- **THEN** the stage 1 list shows the same file's farms, and nothing is validated until the user
  presses "Validar"

#### Scenario: Back to the polygons from the layers

- **WHEN** the user uploaded an Excel and drew a farm on stage 2, pressed "Continuar", and then
  pressed "Ver polígonos" on the layers page
- **THEN** the stage 2 upload page lists the Excel's farms and the drawn farm

### Requirement: Confirming the list keeps the results that still describe it

Stage 2's "Elegir capas" SHALL compare the upload list with the one the loaded farms were parsed
from. When the list changed, the new farms SHALL replace the earlier ones, and the validation
results and the analysis results of the earlier farms SHALL be dropped. When it didn't change,
"Elegir capas" SHALL keep the farms, the validation results and the analysis results, and go to the
layers page, without asking. Stage 1's "Validar polígonos" SHALL always parse and validate the list again,
and drop the analysis results, as it does today.

Before either button drops an analysis that exists (outdated or not), the page SHALL ask for a
confirmation, in a warning dialog titled "Se borrará el análisis" ("The analysis will be deleted")
with "Cancelar" and "Continuar" ("Cancel", "Continue"), the destructive answer not in the flow's
blue:
- stage 1's "Validar polígonos": "Si validas de nuevo, se borra el análisis. ¿Continuar?" ("If you validate
  again, the analysis is deleted. Continue?");
- stage 2's "Elegir capas" with a changed list: "La lista cambió: si continúas, se borran la
  validación y el análisis. ¿Continuar?" ("The list changed: if you continue, the validation and the
  analysis are deleted. Continue?"), or, when there is no validation, "La lista cambió: si
  continúas, se borra el análisis. ¿Continuar?" ("The list changed: if you continue, the analysis is
  deleted. Continue?").

"Cancelar" SHALL close the dialog and change nothing; "Continuar" SHALL do what the button does
without the dialog. Without an analysis, neither button SHALL ask.

Emptying the list SHALL NOT drop the loaded farms or their results by itself. While farms are
loaded, both upload pages SHALL keep their bottom bar with an emptied list, saying it is empty,
with the button off until the list has a farm again.

#### Scenario: An unchanged list

- **WHEN** the user analysed the farms of an Excel, opened the stage 2 upload page through "Ver
  polígonos" and pressed "Elegir capas" without changes
- **THEN** no dialog opens, the layers page opens, and stage 2 still has its results

#### Scenario: A row deleted

- **WHEN** the user validated and analysed the farms of an Excel, opened the stage 2 upload page,
  deleted a row and pressed "Elegir capas"
- **THEN** a dialog says "La lista cambió: si continúas, se borran la validación y el análisis.
  ¿Continuar?"; after "Continuar" the layers page opens with one polygon fewer, and the earlier
  validation and analysis results are dropped

#### Scenario: Cancelling on stage 2

- **WHEN** the same dialog is open and the user presses "Cancelar"
- **THEN** the dialog closes, the user stays on the upload page, and the farms, the validation and
  the analysis are kept

#### Scenario: A changed list after a direct analysis

- **WHEN** the user analysed farms directly on stage 2, without a validation, changed the list and
  pressed "Elegir capas"
- **THEN** the dialog says "La lista cambió: si continúas, se borra el análisis. ¿Continuar?"

#### Scenario: A changed list without an analysis

- **WHEN** the user validated the farms, added a file on the stage 2 upload page and pressed
  "Elegir capas", with no analysis yet
- **THEN** no dialog opens, and the layers page opens with the new farms

#### Scenario: Validating again an unchanged list

- **WHEN** the user analysed the farms of an Excel, opened the stage 1 upload page and pressed
  "Validar polígonos" without changes
- **THEN** a dialog says "Si validas de nuevo, se borra el análisis. ¿Continuar?"; after
  "Continuar" the farms are validated again and the analysis results are dropped; after
  "Cancelar" nothing changes

#### Scenario: Validating without an analysis

- **WHEN** no analysis exists and the user presses "Validar polígonos" on stage 1
- **THEN** no dialog opens and the farms are validated

#### Scenario: The list emptied

- **WHEN** the user analysed the farms of an Excel, opened the stage 2 upload page and pressed
  "Quitar todos"
- **THEN** the bar stays, says the list is empty, and its "Elegir capas" is off; the farms and their
  results stay until a new list is confirmed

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

### Requirement: Rows with problems are marked in the list

Each row of the upload list SHALL show its state in the Estado column: "Cargada" ("Loaded") when its file can be uploaded; "Con error" ("Error") when it has problems of its own (see "Deleting a row drops its problems"); "Excluida" ("Excluded") when it has none but its file can't be uploaded, since a file with any error uploads none of its farms. A drawn farm SHALL be "Cargada" while it has every mandatory datum of the current fields, and "Con error" when it lacks one (`manual-farm-entry`, "A drawn farm is checked again when the fields change"). The Spanish states SHALL be feminine, after "parcela".

A row with problems of its own SHALL also show an icon in its ID cell: the warning icon of the file headers when the row only lacks mandatory data, and their error icon otherwise. Hovering or focusing the icon SHALL show the row's problems, the other-country message first. The icon SHALL be reachable with the keyboard and SHALL have an accessible name with the farm's name and its problems, in the user's language. The row SHALL be tinted with the warning background when it only lacks mandatory data, and with the error background otherwise. An "Excluida" row SHALL be drawn in the muted text colour, which keeps AA contrast. A row without problems of its own, a drawn farm that lacks no mandatory datum, and a row of an Excel joined to a geo file SHALL show no icon and no tint. A drawn farm that lacks mandatory data SHALL show the warning icon and the warning tint. A deleted row's problems SHALL never be shown on another row.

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

#### Scenario: A drawn farm that lacks data of the new fields

- **WHEN** the list has a drawn farm without a crop type and the fields change so that the crop type is mandatory
- **THEN** its row reads "Con error" with the warning icon and the warning tint, and its tooltip names «Tipo de cultivo»

### Requirement: The upload page's footer shows from the empty list

Both upload pages (stage 1 and stage 2) SHALL show the flow's step footer from the moment they
open, empty list included. It SHALL count the list's polygons and points, and its button SHALL be
"Validar polígonos" on stage 1 and "Elegir capas" on stage 2. While the list is empty the button
SHALL be off and the footer SHALL say "Sube o dibuja al menos una parcela."; while a source has
problems it SHALL be off and say how many sources have problems.

#### Scenario: An empty upload

- **WHEN** the user opens `/polygons-validation/upload-data` with nothing loaded
- **THEN** the footer shows "0 polígonos", "0 puntos", "Sube o dibuja al menos una parcela." and a
  disabled "Validar polígonos"

#### Scenario: Stage 2's upload

- **WHEN** the user has a farm in the list on `/territorial-analysis/upload-data`
- **THEN** the footer's button reads "Elegir capas" and is on

### Requirement: The upload table's ID is plain text

The upload table SHALL show each farm's ID in the table's text colour, not in the link blue,
since it opens nothing. The drawing method's area SHALL have a plain background, without a photo,
and a button of the flow's standard size.

#### Scenario: A listed farm

- **WHEN** the list shows farm F01
- **THEN** "F01" is drawn in the table's ink colour and does not look like a link

#### Scenario: The drawing area

- **WHEN** the user chooses "Dibujar en el mapa"
- **THEN** the area has a plain light background and its button has the size of the flow's other
  buttons

### Requirement: The upload template is generated from the country's fields

The upload template SHALL be generated in the browser from a country's upload fields (`GET /fields`), a language and a variant: method 1's, with the coordinate columns, or method 3's, without them.

- Row 1 SHALL mark each required column with "OBLIGATORIO" (es) or "MANDATORY" (en): always the producer; the three coordinate columns in method 1's template; the ID in method 3's; and the column of each builtin or custom field whose `required` is true (both columns of a required `production`). The document columns SHALL never be marked.
- Row 2 SHALL hold one header per column of each enabled field, in the order of the fields: the field's label in the language for a single-column field, and the fixed header of each column for production, coordinates and documents. The Spanish header of the coordinates column SHALL be "Coordenadas parcela".
- Row 3 SHALL hold an example: the fixed one for the core and builtin columns, and for a custom field its example in the language, or else a hint for its type (`dd/mm/aaaa` or `dd/mm/yyyy` for a date).
- A disabled field SHALL have no column; a disabled `production` has neither the quantity nor the unit column, and a disabled `productionDate` has no end-date column either.
- The date columns, a custom date field's included, SHALL be formatted as text from row 3 down, so a typed date stays as written.

The file SHALL be named `m1-upload-file-template-<cc>-<lang>.xlsx`, or `m1-upload-file-template-geo-<cc>-<lang>.xlsx` for method 3, with the country code in lower case. When the flow's chosen report is not the built-in one (`report-types`), its id SHALL follow the country code, after a hyphen; the built-in report's names SHALL NOT change. For example `m1-upload-file-template-co-organico-es.xlsx`. With the default configuration, the generated templates SHALL have the same rows 1 to 3 as the default template fixtures (`src/test/fixtures/upload-templates/`), column for column.

#### Scenario: A country with a required custom field

- **WHEN** CO's fields include the custom field `rfa` labelled "Certificación RFA", required and without an example, after `association`, and CO's template is generated for method 1 in Spanish
- **THEN** it has a "Certificación RFA" column after "Asociación", marked "OBLIGATORIO", with "Texto" in row 3

#### Scenario: A disabled builtin

- **WHEN** CO's fields have `region` disabled
- **THEN** neither of CO's templates has a "Región" column

#### Scenario: Optional and disabled production fields

- **WHEN** CO's fields have `cropType` enabled and not required, and `production` and `productionDate` disabled
- **THEN** CO's Spanish method 1 template has a "Tipo de cultivo" column with no mark in row 1, and no "Fecha producción", "Fecha fin producción", "Cantidad producción" or "Unidad cantidad producción" column

#### Scenario: The documents are never marked

- **WHEN** any country's template is generated
- **THEN** no document column is marked "OBLIGATORIO"

#### Scenario: A renamed builtin

- **WHEN** CO's fields label `association` "Cooperativa" in Spanish
- **THEN** CO's Spanish template has the header "Cooperativa" in the position of `association`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` gets its templates generated in either language
- **THEN** their rows 1 to 3 equal those of the default template fixtures

#### Scenario: The Spanish coordinates header

- **WHEN** any country's method 1 template is generated in Spanish
- **THEN** its coordinates column's header is "Coordenadas parcela"

#### Scenario: The template of another report

- **WHEN** CO is selected, the chosen report is `organico` and the user downloads method 3's template in Spanish
- **THEN** the browser saves `m1-upload-file-template-geo-co-organico-es.xlsx`, generated from `organico`'s fields

### Requirement: The step's template downloads follow the selected country

Methods 1 and 3 SHALL download the selected country's generated template (method 3's variant without coordinates), in the page's language, saved as a file without leaving the page. While the country's fields load, both downloads SHALL be disabled. If the fields can't be loaded, both SHALL stay disabled and a message SHALL say the template can't be downloaded now and to reload the page. No template SHALL be downloaded from a static file.

#### Scenario: Method 1's template

- **WHEN** CO is selected, its fields are loaded and the user activates "Plantilla" in method 1 in Spanish
- **THEN** the browser saves `m1-upload-file-template-co-es.xlsx`, generated from CO's fields

#### Scenario: Method 3's template

- **WHEN** the same user activates "Plantilla" in method 3
- **THEN** the browser saves `m1-upload-file-template-geo-co-es.xlsx`, without coordinate columns

#### Scenario: The fields are loading

- **WHEN** the user selected a country and its fields haven't arrived
- **THEN** the template downloads of methods 1 and 3 are disabled

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** the template downloads of methods 1 and 3 are disabled, with a message saying to reload the page

### Requirement: The Excel reader follows the country's fields

The Excel reader of methods 1 and 3 SHALL take the selected country's upload fields:

- a header SHALL be recognized by the fixed Spanish and English names of the core and builtin columns, by their legacy names (the Spanish "coordenadas finca" of the coordinates column, printed by the templates before "Coordenadas parcela"), by the country's current Spanish and English labels of `region` and `association`, and by a custom field's `key` or its Spanish and English labels, ignoring case, surrounding spaces and repeated inner spaces; a fixed or legacy name SHALL win over a label;
- the required columns SHALL be the producer; the three coordinate columns in method 1 and the ID in method 3; plus the columns of each builtin or custom field whose `required` is true (`productionDate`, `productionDateEnd`, both columns of `production`, `cropType`, `region`, `association`, a custom field). Without the country's fields (still loading or failed), they SHALL be the default configuration's: producer, production date, production quantity and unit, and crop type, plus the coordinates or the ID;
- in a row, a production quantity without its unit SHALL be an error of the row that names the unit column as missing, and a production end date without a start date SHALL name the production date column as missing, even when those fields aren't required; a unit without a quantity SHALL NOT be an error;
- a custom field's values SHALL go to the row's `attributes` under its `key`, and SHALL be left out when empty; a row without custom values SHALL have no `attributes`;
- a column of a disabled field, or of no known field, SHALL be ignored;
- the header row SHALL be read over the whole width of the sheet.

A required column missing from the file SHALL be one error of the file that names the column in the page's language, as the current template prints it, and asks to download the updated template; it SHALL NOT also be reported on each row. An Excel without any coordinates on method 1 SHALL instead be left out of the list with the offer to use it in method 3 (see "An Excel without coordinates offers method 3"), not with a missing column per row.

A custom value SHALL be checked as `POST /farms/parse` checks it, and each problem SHALL be an error of its row that names the field's label and the row: a required field left empty; a `number` that is neither a number cell nor text in the page language's number format (see "Text numbers follow the page language"); a `date` that isn't `dd/mm/aaaa` or `aaaa-mm-dd` or doesn't exist; a `link` that isn't an `http` or `https` URL with a host; a `text` longer than 500 characters once trimmed, or any value longer than 2048. A date cell SHALL be sent as `yyyy-mm-dd`, and a number cell of a `text` or `link` field as its text.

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

#### Scenario: An Excel from the default template under a country without production

- **WHEN** CO disables `production`, `productionDate` and `cropType`, and the user drops an Excel filled from the default template, with every production column filled in
- **THEN** its farms are read without errors and are sent without production date, quantity, unit and crop type

#### Scenario: Optional production data left empty

- **WHEN** CO keeps `production` and `cropType` enabled and not required, and row 5 leaves the quantity, the unit and the crop type empty
- **THEN** row 5 has no error

#### Scenario: A quantity without its unit

- **WHEN** CO keeps `production` enabled and not required, and row 6 has the quantity "12" and no unit
- **THEN** row 6 has an error saying the unit column's data is missing in row 6

#### Scenario: A custom number in the wrong format

- **WHEN** CO has the number field `peso`, the page is in English and a row has the text "1.234,5" in it
- **THEN** that row has an error naming the field, the value and the row, and saying that in English decimals are written with a point

### Requirement: The Excel examples are generated from the country's fields

Card 1's example and card 3's Excel example SHALL be generated in the browser from the selected country's upload fields and the page's language, like the template of the same method:
- rows 1 to 3 SHALL be that method's template for the country;
- from row 4, one row per example farm (five, four polygons and a point), with a value in every column of an enabled field that the example data has, and in every column of a required field;
- a custom field SHALL get a valid value for its type on every farm: for `text`, its example in the language when it has one of at most 500 characters, otherwise a fixed text; for `number`, a number cell; for `date`, the farm's production date; for `link`, an `https` URL;
- with the default configuration, the farms SHALL be read with the same values as the default example fixtures (`src/test/fixtures/upload-examples/`).

The download SHALL follow the selected country like the template's: disabled while its fields load; disabled, with one message per method saying to reload the page, when they can't be loaded. No Excel example SHALL be downloaded from a static file. The files SHALL be named `ejemplo-parcelas-con-coordenadas-<cc>.xlsx` and `ejemplo-datos-produccion-por-id-<cc>.xlsx` in Spanish, and `example-farms-with-coordinates-<cc>.xlsx` and `example-production-data-by-id-<cc>.xlsx` in English, with the country code in lower case. When the flow's chosen report is not the built-in one (`report-types`), its id SHALL follow the country code, after a hyphen; the built-in report's names SHALL NOT change. For example `ejemplo-parcelas-con-coordenadas-co-organico.xlsx`.

#### Scenario: A required field the example data leaves empty

- **WHEN** CO requires `association` and the user downloads card 1's example
- **THEN** every farm of the file has an association

#### Scenario: Custom fields of every type

- **WHEN** CO has required custom fields of type `text`, `number`, `date` and `link`, and the user drops card 3's KML and Excel examples on card 3
- **THEN** the five farms are added without errors, each with the four values in `attributes`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` is selected and the user downloads card 1's example in English
- **THEN** the browser saves `example-farms-with-coordinates-<cc>.xlsx`, whose farms are read as the default example fixture's

#### Scenario: The Spanish name

- **WHEN** CO is selected, the page is in Spanish and the user downloads card 1's example
- **THEN** the browser saves `ejemplo-parcelas-con-coordenadas-co.xlsx`

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 1's template and example are disabled, and the card shows one message saying to reload the page

#### Scenario: The example of another report

- **WHEN** CO is selected, the chosen report is `organico` and the user downloads method 1's example in Spanish
- **THEN** the browser saves `ejemplo-parcelas-con-coordenadas-co-organico.xlsx`

### Requirement: Card 2's examples follow the country's fields

Card 2's GeoJSON example SHALL be generated in the browser from the selected country's upload fields and the page's language: one feature per example farm (four polygons and a point), with the attribute names of today's example (`id`, `ProducerName`, `productionDate`, `productionQuantity`, `productionQuantityUnit`, `cropType`, `Area`, `region`, `association`), without a disabled builtin field, plus each enabled custom field under its `key` with a valid value for its type (a JSON number for `number`, `yyyy-mm-dd` for `date`). Every farm SHALL have a value for every required field, the first document link for a required `documents` included. With the default configuration, its farms SHALL be read with the same values as the static GeoJSON before per-country fields. It SHALL be named `ejemplo-parcelas-con-datos-<cc>.geojson` in Spanish and `example-farms-with-data-<cc>.geojson` in English, the country code in lower case. When the flow's chosen report is not the built-in one (`report-types`), its id SHALL follow the country code, after a hyphen; the built-in report's names SHALL NOT change. Its download SHALL follow the selected country like the Excel examples'.

Card 2 SHALL offer the static Shapefile example only when the country's fields are loaded and every required attribute of them is one that the Shapefile fills on every feature (producer, production date, quantity and unit, crop type and region). Otherwise it SHALL NOT be offered, and, with the fields loaded, a note SHALL say to use the GeoJSON example. The Spanish Shapefile example SHALL be `ejemplo-parcelas-con-datos-shapefile.zip`, and card 3's Spanish KML example `ejemplo-parcelas-por-id.kml`.

#### Scenario: A required custom field

- **WHEN** CO requires the custom field `cert_rfa` and the user downloads card 2's GeoJSON example and drops it on card 2
- **THEN** its five farms are added without errors, each with `cert_rfa` in `attributes`

#### Scenario: The Shapefile with a required custom field

- **WHEN** CO requires `cert_rfa`
- **THEN** card 2 offers no Shapefile example, and a note says to use the GeoJSON example

#### Scenario: The Shapefile with the default configuration

- **WHEN** a country without `fields.json` is selected
- **THEN** card 2 offers the Shapefile example, which uploads without errors

#### Scenario: The Spanish static examples

- **WHEN** a country without `fields.json` is selected and the page is in Spanish
- **THEN** card 2's Shapefile link is `/files/examples/es/ejemplo-parcelas-con-datos-shapefile.zip` and card 3's KML link is `/files/examples/es/ejemplo-parcelas-por-id.kml`

#### Scenario: A disabled region

- **WHEN** CO disables `region` and the user downloads card 2's GeoJSON example
- **THEN** its features have no `region` property

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 2's GeoJSON example is disabled with the message to reload the page, and no Shapefile example is offered

### Requirement: Generated examples are not served as static files

The examples generated in the browser (card 1's Excel, card 3's Excel and card 2's GeoJSON) SHALL NOT be served from `public/`. Their versions with the default fields SHALL be kept as test fixtures, which the web and the API tests upload. The KML and the Shapefile examples SHALL stay served as static files.

#### Scenario: The old URL of an example

- **WHEN** someone requests `/files/examples/es/ejemplo-fincas-con-coordenadas.xlsx`
- **THEN** the app serves no file there

#### Scenario: The examples still upload in the API

- **WHEN** the API's tests run with `apps/web` available
- **THEN** the fixtures' Excel examples and GeoJSON, and the static KML and Shapefile, upload through `/farms/import` and `/farms/parse` without errors

### Requirement: Example farms are placed in the selected country

Card 1's Excel example and card 2's GeoJSON example SHALL place their five farms (four polygons and a point, with today's shapes) in a coffee-growing area of the selected country, and their `region` SHALL name that area:

| Country | Card 1's Excel | Card 2's GeoJSON |
|---|---|---|
| CO | Caldas, around Chinchiná | Risaralda |
| EC | Loja, around Catacocha | Zamora Chinchipe |
| CR | Heredia (as before) | Alajuela (as before) |

A country without places of its own SHALL get Costa Rica's farms and regions. Costa Rica's files SHALL stay as before this requirement, so the default fixtures keep matching. Card 3's examples SHALL NOT change.

#### Scenario: Colombia

- **WHEN** CO is selected and the user downloads card 1's example
- **THEN** the five farms have region «Caldas» and coordinates around longitude -75.61, latitude 4.98, and validating them in CO flags none as outside the declared country

#### Scenario: Ecuador GeoJSON

- **WHEN** EC is selected and the user downloads card 2's GeoJSON example
- **THEN** the five features have region «Zamora Chinchipe» and coordinates around longitude -78.96, latitude -4.07

#### Scenario: A country without places

- **WHEN** a country other than CO, EC and CR is selected and the user downloads card 1's example
- **THEN** the farms are Costa Rica's, in Heredia

### Requirement: The Excel's example row is dropped by position

The Excel reader SHALL read the headers from row 2 and SHALL NOT read row 3, by its position, whether it is empty, holds the template's example or holds anything else. Every row from row 4 down that isn't empty SHALL be read as a farm, and every message about a farm SHALL name the row it is on in the file, empty rows above it included.

When row 3 looks like a farm, reading the file SHALL show a warning that says row 3 is the example row, isn't read, and that a farm on it must move to row 4 or below. Row 3 looks like a farm when its production date cell is a valid date (the template's example never is), or, in a file without a production date column, when its ID cell is filled and is none of the templates' ID examples in Spanish or English, of either method (compared ignoring case, surrounding spaces and repeated inner spaces or line breaks). The warning SHALL NOT block the file. This SHALL hold for the Excel with coordinates and for the Excel joined to a geo file.

#### Scenario: A blank example row

- **WHEN** the user drops an Excel whose row 3 is empty and whose farms QA-301, QA-302 and QA-303 are on rows 4, 5 and 6
- **THEN** the three farms are listed, and a problem of QA-302 names row 5

#### Scenario: A farm on row 3

- **WHEN** the user drops an Excel whose example row was deleted, so its first farm, with production date 10/02/2025, is on row 3
- **THEN** that farm isn't listed, the farms from row 4 are, and a warning says row 3 is the example row and that a farm on it must move to row 4 or below

#### Scenario: The template's example

- **WHEN** the user drops an Excel whose row 3 is the template's example
- **THEN** no warning about row 3 is shown

#### Scenario: A farm on row 3 without a production date column

- **WHEN** CO disables `productionDate`, and the user drops CO's Excel whose example row was deleted, so the farm "QA-1" is on row 3
- **THEN** the warning about row 3 is shown

#### Scenario: The example row without a production date column

- **WHEN** CO disables `productionDate` and the user drops CO's template, filled from row 4, with row 3 untouched
- **THEN** no warning about row 3 is shown

### Requirement: A repeated ID inside one file is marked on its rows

In a listed Excel with coordinates, and in a listed geo file without an attached Excel, each listed row whose ID (as the upload compares IDs) repeats the ID of another listed row of the same file SHALL be marked as a problem: «El ID {{id}} se repite en el Excel (filas {{rows}})» with the file rows of every repeated row, or «El ID {{id}} se repite en el archivo geográfico (elementos {{features}})» with their 1-based positions. The file SHALL NOT be uploadable while such a mark remains. The marks SHALL follow the listed rows: removing a row SHALL recompute them, so removing all but one of the repeated rows clears the others' marks. A row without an ID SHALL NOT be marked. All texts SHALL be in `es` and `en`.

#### Scenario: Two rows with one ID

- **WHEN** the user drops an Excel whose rows 4 and 5 both have ID QA-401
- **THEN** both rows are marked «El ID QA-401 se repite en el Excel (filas 4, 5)» and the file can't be uploaded

#### Scenario: Removing one of them

- **WHEN** the user then removes the row on row 5
- **THEN** the row on row 4 has no mark, and the file can be uploaded

#### Scenario: A geo file

- **WHEN** the user drops a GeoJSON whose features 1 and 3 both have ID G-1
- **THEN** both are marked «El ID G-1 se repite en el archivo geográfico (elementos 1, 3)»

### Requirement: An attribute written in different case is one attribute

When a geo file names the same attribute with different case or spacing in different features, or twice in one feature (`certificac` and `CERTIFICAC`), the web SHALL read it as one attribute and, in each feature, SHALL take the spelling that has a value. A spelling without a value SHALL NOT hide one that has a value, whatever their order in the feature.

#### Scenario: Two spellings across features

- **WHEN** CO has the custom field `certificac` labelled "Certificación RFA", and a GeoJSON's first feature has `certificac` `RFA-G-101` while its third has `CERTIFICAC` `RFA-G-103`
- **THEN** the first farm has `attributes` `{"certificac": "RFA-G-101"}` and the third `{"certificac": "RFA-G-103"}`, and the file is not listed as missing data

#### Scenario: The empty spelling comes last

- **WHEN** the import answers a feature with `CERTIFICAC` `RFA-G-103` followed by `certificac` null
- **THEN** that farm has `attributes` `{"certificac": "RFA-G-103"}`

### Requirement: The Spanish interface calls the unit a "parcela"

Every Spanish interface string SHALL call the unit of analysis "parcela" (plural "parcelas"),
never "finca". The English interface SHALL keep "farm". "Polígono" and "punto" SHALL keep naming
the geometry. A test SHALL fail when a Spanish locale string says "finca" or "fincas".

#### Scenario: The manual farm form

- **WHEN** the page is in Spanish and the user opens the form to draw a farm
- **THEN** its title reads "Agregar parcela manualmente"

#### Scenario: The upload summary

- **WHEN** the page is in Spanish and the list has 3 polygons and 1 point
- **THEN** the summary reads "4 parcelas: 3 polígonos y 1 punto"

#### Scenario: The English interface

- **WHEN** the page is in English and the user opens the same form
- **THEN** its title still says "farm"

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

### Requirement: A drop shows what it added

When the files dropped on a method's drop zone have been read and at least one of them was listed, the step SHALL do two things:

- **Summarize the drop in that method's drop zone**, under its call to action: the file's name, or "N archivos" ("N files") for several, then " · " and the farms they listed ("5 parcelas", with a check) when they can all be uploaded, or "V de N cargadas" ("V of N loaded") in the warning colour when one of them can't. Method 3 SHALL show the line under its two drop zones. The line SHALL go away when none of those files is in the list any more, and SHALL be replaced by the next drop's. It SHALL show only on the method the files were dropped on.
- **Scroll the page to the block of the first file the drop listed**, smoothly, or without animation when the user's system asks for reduced motion. The block SHALL end up below the application header, not under it.

A file that isn't listed (an Excel without coordinates on method 1) SHALL be left out of the line and SHALL NOT be scrolled to; method 1 shows it on its own line under the drop zone (see "An Excel without coordinates offers method 3"). Opening the page with a list that is already there SHALL NOT scroll it.

#### Scenario: One file

- **WHEN** the user drops `03_fincas.xlsx` with 5 valid farms on method 1
- **THEN** the drop zone reads "03_fincas.xlsx · 5 parcelas" with a check, and the page scrolls smoothly to that file's block

#### Scenario: A rejected file

- **WHEN** the dropped Excel has 5 farms, one of which has an error
- **THEN** the drop zone reads "03_fincas.xlsx · 0 de 5 cargadas" in the warning colour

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

### Requirement: Removing several sources asks first

When the list has more than one source (files or drawn farms), "Quitar todos" SHALL open a confirmation dialog in the warning style of the dialog that guards the analysis. It SHALL say how many sources leave the list and that this can't be undone. "Cancelar" SHALL close it and keep the list. "Quitar todos", in the error colour, SHALL empty the list. With one source, "Quitar todos" SHALL remove it at once, without a dialog. Emptying the list SHALL still drop nothing else, as "Confirming the list keeps the results that still describe it" says.

#### Scenario: Several files

- **WHEN** the list has 2 Excel files and a drawn farm and the user presses "Quitar todos"
- **THEN** a dialog asks to confirm removing the 3 sources, and the list is unchanged until the user answers

#### Scenario: Cancelling

- **WHEN** the user presses "Cancelar" in that dialog
- **THEN** it closes and the 3 sources stay

#### Scenario: Confirming

- **WHEN** the user presses "Quitar todos" in that dialog
- **THEN** the list is empty

#### Scenario: One source

- **WHEN** the list has only one Excel and the user presses "Quitar todos"
- **THEN** the Excel leaves the list at once, without a dialog

### Requirement: An Excel without coordinates offers method 3

When an Excel dropped on method 1 ("Plantilla Excel") has no coordinates in any of its farms, it SHALL NOT be listed, and under method 1's drop zone, outside it, the step SHALL show one line per such file of the drop: a warning icon and "<archivo> no tiene coordenadas." ("<file> has no coordinates.") in the warning colour, followed by a button "Usarlo en «Archivo geográfico + Excel»" ("Use it in “Geo file + Excel”"). Pressing the button SHALL NOT open the file picker of the drop zone.

The button SHALL select method 3 ("Archivo geográfico + Excel"), move the keyboard focus to that method, and put the file in method 3's Excel zone:

- when method 3 has no geo file yet, the Excel SHALL wait there, and the panel SHALL say the geo file is missing, as when the Excel is dropped on that zone;
- when method 3 already has its geo file, the two files SHALL be added to the list as one source, joined by ID, as when both are dropped there;
- when method 3's Excel zone already has another Excel, the moved file SHALL take its place.

The lines SHALL belong to method 1's last drop that reached the step: the next such drop SHALL replace them, with none when that drop left no file out; pressing a line's button SHALL remove that line and keep the others; they SHALL show only while method 1 is selected, and SHALL be back when the user selects method 1 again. "Quitar todos" that empties the list (confirmed in its dialog, or pressed with a single source) SHALL remove the lines, and cancelling its dialog SHALL keep them. A change of the selected country SHALL remove them too; opening the step with a country already selected SHALL NOT. A file rejected by its type (a geo file on method 1) SHALL keep its existing notice and SHALL NOT get a line. A file the step stopped reading because the flow started over SHALL get neither the line nor the notice.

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

#### Scenario: Removing everything clears the lines

- **WHEN** a line "fincas.xlsx no tiene coordenadas." is shown and the user confirms "Quitar todos" with several sources, or presses it with a single source
- **THEN** the line and its button are gone

#### Scenario: Cancelling the removal keeps the lines

- **WHEN** a line is shown, the user presses "Quitar todos" with several sources and cancels the dialog
- **THEN** the line is still shown

#### Scenario: Changing the country clears the lines

- **WHEN** a line is shown and the selected country changes
- **THEN** the line and its button are gone

#### Scenario: The same country keeps the lines

- **WHEN** a line is shown and the step renders again with the same selected country
- **THEN** the line is still shown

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

### Requirement: An Excel that can't be read says why

When an Excel can't be opened (damaged, cut short or protected with a password), the step SHALL list
it with the error "No se pudo leer el archivo. Revisa que sea un Excel (.xlsx o .xls) válido y sin
contraseña" / "The file could not be read. Check that it is a valid Excel (.xlsx or .xls) without a
password". When none of its sheets has any text, the step SHALL list it with "El archivo está vacío" /
"The file is empty". When its first sheet, the only one read, has no text but another sheet does, the
step SHALL list it with "La primera hoja está vacía. Pon tus parcelas en la primera hoja del Excel" /
"The first sheet is empty. Put your farms in the Excel's first sheet". In every case the file SHALL add no farms, SHALL NOT be uploadable, SHALL
NOT be taken for an Excel without coordinates, and the step SHALL stop showing it as being read. An
Excel attached to a geo file SHALL give the same errors on the geo file's block, which SHALL keep its
geometries and still let the user change or remove the Excel.

#### Scenario: A damaged Excel

- **WHEN** the user drops on method 1 an .xlsx cut in half
- **THEN** it is listed with the error that the file could not be read, and the step no longer says
  "Leyendo…"

#### Scenario: A blank Excel

- **WHEN** the user drops an Excel with nothing written in it, or a 0-byte .xlsx
- **THEN** it is listed with "El archivo está vacío", and no farm is added

#### Scenario: The farms are on the second sheet

- **WHEN** the user drops an Excel whose first sheet is blank and whose second sheet has the farms
- **THEN** it is listed with the error that the first sheet is empty, and no farm is added

#### Scenario: A damaged Excel next to a geo file

- **WHEN** the user attaches a damaged Excel to a listed GeoJSON
- **THEN** the GeoJSON's block shows the error, and attaching a valid Excel instead clears it

#### Scenario: A template without farms

- **WHEN** the user drops the template with its header rows and no farm
- **THEN** it isn't reported as empty nor as unreadable

### Requirement: The template shows how to write numbers

The upload template's example row (row 3) SHALL say, in the template's language, how decimals are written, above the example value, in the production quantity and the area: in Spanish `Decimales con coma`, then `48,5` and `5,57`; in English `Decimal point`, then `48.5` and `5.57`. A custom `number` field without its own example SHALL have the hint `Número (decimales con coma: 1,5)` / `Number (decimal point: 1.5)`. The example row SHALL stay dropped by position (see "The Excel's example row is dropped by position").

#### Scenario: The Spanish template

- **WHEN** the user downloads the Spanish template for method 1
- **THEN** row 3 shows "Decimales con coma" and `48,5` under "Cantidad producción", and "Decimales con coma" and `5,57` under "Superficie [hectáreas]"

#### Scenario: The English template

- **WHEN** the user downloads the English template for method 1
- **THEN** row 3 shows "Decimal point" and `48.5` under "Production quantity", and "Decimal point" and `5.57` under the area

#### Scenario: A custom number field

- **WHEN** CO has the custom `number` field `peso` without an example and its Spanish template is generated
- **THEN** row 3 of that column shows "Número (decimales con coma: 1,5)"

#### Scenario: The example row is not data

- **WHEN** the user uploads the template with its example row untouched and one farm in row 4
- **THEN** only the farm of row 4 is read, with no error from row 3

### Requirement: Ambiguous text numbers are rejected

A number written as text with a single separator, `.` or `,`, followed by exactly three digits, after one to three digits that don't start with 0 (`"1.200"`, `"12,500"`, `"-3.400"`), SHALL be ambiguous: it can be a thousands separator or a decimal one. In the production quantity, the area and each custom `number` field, an ambiguous value SHALL NOT be converted to a number nor sent as a value: it SHALL be an error of its row in the Excel reader (methods 1 and 3) and of its feature in a geo file (methods 2 and 3), naming the field, the value and the row or feature, and asking to write the number without a thousands separator. A source with such an error SHALL NOT be uploadable.

A number cell of an Excel and a number of a geo file's attributes SHALL never be ambiguous. Text with no separator, with a separator followed by other than three digits (`"1200.5"`, `"1.5"`), with a leading group of `0` (`"0.500"`) or with two kinds of separator (`"1.200,5"`, `"1,200.5"`) SHALL be read as before.

#### Scenario: A GeoJSON with an ambiguous quantity

- **WHEN** the user drops a GeoJSON whose first feature has `"productionQuantity": "1.200"`
- **THEN** that row shows the error icon, its message names the production quantity, the value `1.200` and the feature and asks to write the number without a thousands separator, and the file can't be uploaded

#### Scenario: A plain decimal in a GeoJSON

- **WHEN** a feature has `"productionQuantity": "1200.5"`
- **THEN** its farm is sent with the production quantity 1200.5, in Spanish and in English

#### Scenario: A comma in a Shapefile

- **WHEN** a Shapefile's feature has `CANTIDAD` `"1,200"` as text, and the page is in Spanish
- **THEN** that feature has the ambiguous-number error instead of being read as 1.2

#### Scenario: A custom number in a geo file

- **WHEN** CO has the `number` custom field `peso` and a feature has `peso` `"2.500"`
- **THEN** that feature has the ambiguous-number error naming the field's label, and its farm has no `peso` attribute

#### Scenario: A text cell in an Excel

- **WHEN** the page is in English and row 4 of an Excel has the text `"1.200"` in "Production quantity"
- **THEN** the source shows an error naming "Production quantity", the value and row 4, and can't be uploaded

#### Scenario: A number cell in an Excel

- **WHEN** row 4 has the number cell 1200 in "Cantidad producción"
- **THEN** its farm is sent with the production quantity 1200 and no error

#### Scenario: The area

- **WHEN** a point's feature has `"area": "2.500"`
- **THEN** that feature has the ambiguous-number error naming the area

### Requirement: A geo file's mixed column keeps the ambiguity check

An ambiguous text number in a GeoJSON column whose other features hold numbers SHALL be rejected as any other ambiguous text number (see "Ambiguous text numbers are rejected"): the upload SHALL NOT read it as a decimal.

#### Scenario: The review's file 07

- **WHEN** the user drops a GeoJSON whose features have `"productionQuantity": 1500`, and one, `QA-G-202`, has `"productionQuantity": "1.200"`
- **THEN** the row of `QA-G-202` shows the ambiguous-number error naming the production quantity and the value `1.200`, the file can't be uploaded, and the other farms have the production quantity 1500

#### Scenario: A number with three decimals in a mixed column is read as text

- **WHEN** the user drops a GeoJSON whose features have `"productionQuantity": 1.234` as a JSON number, and one has `"productionQuantity": "2.5"` as text
- **THEN** the import answers `1.234` as the text "1.234", because GDAL keeps no difference between a number and a text in a mixed column, and the upload rejects it as an ambiguous number even though the file wrote a number

### Requirement: Text numbers follow the page language

The upload readers SHALL read a number written as text in the page language's format, the one `POST /farms/parse` reads for the `locale` the web sends (see `upload-fields`, "Text numbers follow the request's locale"): in Spanish a comma for decimals and an optional point between thousands (`3,50`, `1.234,5`); in English a point for decimals and an optional comma between thousands (`3.50`, `1,234.5`). A number cell of an Excel, a number of a geo file's attributes, and a geo file's plain decimal (`1200.5`, see "Ambiguous text numbers are rejected") SHALL be read as they are.

In the production quantity, the area and each custom `number` field, a text value that is not ambiguous and is not in the page language's format SHALL be an error of its row in the Excel reader (methods 1 and 3) and of its feature in a geo file (methods 2 and 3). The error SHALL name the field, the value and the row or feature, and SHALL say why: in Spanish, that decimals are written with a comma and thousands, optionally, with a point (`1.234,5`); in English, that decimals are written with a point and thousands, optionally, with a comma (`1,234.5`). A source with such an error SHALL NOT be uploadable.

#### Scenario: The reported Excel

- **WHEN** the page is in Spanish and row 5 of an Excel has the text `"3.50"` in "Superficie [hectáreas]"
- **THEN** the source shows an error naming "Superficie [hectáreas]", the value `3.50` and row 5, saying that in Spanish decimals are written with a comma, and can't be uploaded

#### Scenario: A decimal comma in Spanish

- **WHEN** the page is in Spanish and row 5 has the text `"3,50"` in "Superficie [hectáreas]"
- **THEN** that row has no error and its farm is sent with the area `"3,50"`

#### Scenario: A decimal comma in English

- **WHEN** the page is in English and row 5 has the text `"3,50"` in the area
- **THEN** the source shows an error naming the area, the value `3,50` and row 5, saying that in English decimals are written with a point

#### Scenario: A custom number in a geo file

- **WHEN** CO has the `number` custom field `peso`, the page is in English, and a feature has `peso` `"2,5"`
- **THEN** that feature has the error naming the field's label and the value, saying that decimals are written with a point, and its farm has no `peso` attribute

### Requirement: A refused upload says which farm failed and why

When `POST /farms/parse` refuses the farms with a coded refusal (see `upload-fields`, "Coded refusals of the parse route"), the upload page (the polygons validation and the territorial analysis) SHALL show, in its error notice, a message in the page's language for that code, built from its params: it SHALL name the farm by its ID when the refusal is about one farm, and say what to fix. The English `message` SHALL NOT be shown. Any other failure (no answer, a 5xx, a 422, or a body that isn't a coded refusal) SHALL keep the message "No se pudieron procesar los datos de las parcelas" / its English counterpart. Every code of the API SHALL have a message in Spanish and in English. Building the message SHALL NOT fail: if the translation throws, the notice SHALL be the generic message, so the page always leaves its loading state.

#### Scenario: The reported open ring

- **WHEN** the page is in Spanish and the API refuses with `open_ring` for `OPEN-RING-01`
- **THEN** the notice says "El polígono de la parcela OPEN-RING-01 no está cerrado: la última coordenada debe ser igual a la primera."

#### Scenario: A number in Spanish

- **WHEN** the page is in Spanish and the API refuses with `invalid_area` for `F02` and the value `3.50`
- **THEN** the notice names `F02` and `3.50` and says that in Spanish decimals are written with a comma

#### Scenario: A number in English

- **WHEN** the page is in English and the API refuses with `invalid_area` for `F02` and the value `3,50`
- **THEN** the notice names `F02` and `3,50` and says that in English decimals are written with a point

#### Scenario: Coordinates out of range

- **WHEN** the page is in Spanish and the API refuses with `coordinates_out_of_range` for `F-DEMO-02` with longitude `-184.37` and latitude `10.14` as numbers
- **THEN** the notice names `F-DEMO-02`, `-184.37` and `10.14` and the page leaves its loading state

#### Scenario: No coded refusal

- **WHEN** the request fails without an answer, or with a 500
- **THEN** the notice says "No se pudieron procesar los datos de las parcelas"

### Requirement: An open polygon ring is an error of its Excel row

In the Excel reader (methods 1 and 3 with coordinates), a farm whose polygon or multipolygon has a ring whose last position differs from its first, in GeoJSON or in WKT, SHALL be an error of its row that says the polygon isn't closed and that its last coordinate must equal the first. The reader SHALL NOT close the ring. A source with such an error SHALL NOT be uploadable. Coordinates that can't be read at all SHALL keep the invalid-coordinates error alone.

#### Scenario: The reported farm

- **WHEN** the page is in Spanish and row 8 of an Excel has GeoJSON Polygon coordinates with 4 positions whose last differs from the first
- **THEN** the source shows "El polígono de la fila 8 no está cerrado: la última coordenada debe ser igual a la primera." and can't be uploaded

#### Scenario: An open WKT ring

- **WHEN** a row has the WKT `POLYGON ((0 0, 1 0, 1 1, 0 1))`
- **THEN** that row has the open-polygon error

#### Scenario: A closed ring

- **WHEN** a row's polygon repeats its first position at the end
- **THEN** that row has no coordinates error

### Requirement: The notice of an out-of-range number says why

When `POST /farms/parse` refuses with `area_out_of_range` or `production_quantity_out_of_range`, the upload page's notice SHALL name the farm and the value and say that it must be a positive, finite number: «La superficie de la parcela {{farmId}} ({{value}}) debe ser un número positivo y finito.» / "The area of farm {{farmId}} ({{value}}) must be a positive, finite number.", and the same for the production quantity.

#### Scenario: A negative area in Spanish

- **WHEN** the page is in Spanish and the API refuses with `area_out_of_range` for `F02` and the value `-3`
- **THEN** the notice says «La superficie de la parcela F02 (-3) debe ser un número positivo y finito.»

#### Scenario: A production quantity in English

- **WHEN** the page is in English and the API refuses with `production_quantity_out_of_range` for `F02` and the value `-5`
- **THEN** the notice says "The production quantity of farm F02 (-5) must be a positive, finite number."

### Requirement: Out-of-range core numbers are errors of their row

In the production quantity and the area, a value that is negative or not finite, written as a number or as a text number in the page language's format, SHALL be an error of its row in the Excel reader (methods 1 and 3) and of its feature in a geo file (methods 2 and 3). The error SHALL name the field, the value and the row or feature, and say that it must be a positive, finite number. A source with such an error SHALL NOT be uploadable. Zero SHALL NOT be an error. A text number whose first group of thousands starts with `0` (`"0.500"` in Spanish, `"0,500"` in English) is not in the page language's format, so it SHALL get the invalid-number error of "Text numbers follow the page language".

#### Scenario: A negative area in an Excel

- **WHEN** the page is in Spanish and row 5 of an Excel has the number `-3` in "Superficie [hectáreas]"
- **THEN** the source shows ««Superficie [hectáreas]» (-3) en la fila 5 debe ser un número positivo y finito.» and can't be uploaded

#### Scenario: An overflowing production quantity in a geo file

- **WHEN** a feature's production quantity is a text of 400 nines
- **THEN** that feature has the out-of-range error and the source can't be uploaded

#### Scenario: A zero-led group in Spanish

- **WHEN** the page is in Spanish and row 5 has the text `"0.500"` in the area
- **THEN** row 5 has the invalid-number error saying that in Spanish decimals are written with a comma

#### Scenario: Zero

- **WHEN** row 5 has the area `0`
- **THEN** row 5 has no number error

### Requirement: On a phone the upload methods are a compact grid

Below 600 px wide the upload methods SHALL be a grid of two columns, each method showing its icon
and its title. The method's description SHALL NOT be shown there, but SHALL stay in the radio's
accessible name, visually hidden, as it is part of it today. A method's loaded count ("5 cargadas", "0 de 5 válidas") SHALL be
shown under its title instead of over its corner. From 600 px up the methods SHALL look as before.

#### Scenario: Phone

- **WHEN** the upload page is opened at 375×812 with a country selected
- **THEN** the four methods are in two rows of two, no description text is shown, and the first
  row of methods starts within the first screen

#### Scenario: The description is still announced

- **WHEN** the upload page is opened at 375 px
- **THEN** the accessible name of the radio "Plantilla Excel" still contains "Muchos polígonos o
  puntos con sus datos de producción."

#### Scenario: A loaded count on a phone

- **WHEN** an Excel with 5 farms is uploaded at 375 px
- **THEN** "5 cargadas" is shown under "Plantilla Excel" and does not overlap the icon or the title

### Requirement: On a phone the upload list's farms are cards

Below 600 px wide, each block of the upload list SHALL show its farms as a list of cards instead
of the table described in "The upload is a list of farms from several sources", one card per farm
in the same order. The list SHALL be named like the table ("Parcelas de <archivo>", or "Parcelas
dibujadas"). A card SHALL show the farm's ID as its title, in the table's text colour ("—" when the
farm has no ID), its producer, its type and its state (see "Rows with problems are marked in the
list") in the state's colour, and a line with its crop and its production (with its unit) when it
has them. A card SHALL have the delete button, and a drawn farm's card SHALL also have the edit
button, with the same accessible names as the table's buttons.

A farm with problems of its own SHALL show the problem icon beside its ID and its problems as
visible text in the card, the other-country message first, without needing to hover or focus
anything. Its card SHALL be tinted with the warning background when the farm only lacks mandatory
data, and with the error background otherwise. An "Excluida" farm's card SHALL be drawn in the
muted text colour. A card without problems of its own SHALL show no icon, no problem text and no
tint.

The list SHALL scroll inside its block, and from 100 farms on only the cards in view (and a few
around) SHALL be in the page; each card in the page SHALL tell screen readers its position and the
list's total. From 600 px up the table SHALL be shown as before.

#### Scenario: Phone

- **WHEN** the upload page lists an Excel of 3 farms at 375 px
- **THEN** the block "Parcelas de fincas.xlsx" is a list of 3 cards in the file's order, and no
  table is rendered

#### Scenario: Desktop

- **WHEN** the same list is shown at 1440 px
- **THEN** it is the table with its header row, and no card is rendered

#### Scenario: A card's content

- **WHEN** farm F01 of producer Ana, a polygon of Cacao with 48,5 kg, is listed at 375 px and its
  file can be uploaded
- **THEN** its card shows "F01", "Ana", "Polígono", "Cargada" in the green of good states, and
  "Cacao · 48,5 kg"

#### Scenario: Problems are readable without a tooltip

- **WHEN** an Excel of 3 farms whose second farm has malformed coordinates is listed at 375 px
- **THEN** the second card shows the error icon, the error tint, "Con error" and the coordinates
  error as text, and the other two cards read "Excluida" in the muted colour

#### Scenario: Actions on a card

- **WHEN** a drawn farm M01 and an Excel farm F02 are listed at 375 px
- **THEN** M01's card has the buttons "Editar M01" and "Quitar M01 de la lista", F02's card has
  only "Quitar F02 de la lista", and pressing it removes F02 from the list

#### Scenario: A long file on a phone

- **WHEN** the user drops an Excel of 2000 farms at 375 px
- **THEN** its list has fewer than 100 cards in the page, the first one is the file's first farm,
  and each card tells screen readers it is one of 2000

### Requirement: The upload step offers the country's report types

When the selected country has more than one report type, the upload page of both stages SHALL show, above the upload methods' section «¿Cómo tienes tus polígonos o puntos?», a section of its own titled «¿Qué tipo de informe quieres generar?» ("Which type of report do you want to create?"), with the subtitle «Define qué datos pide la plantilla y qué muestra el PDF.» ("It sets which data the template asks for and what the PDF shows."). The section SHALL hold a select labelled «Tipo de informe» ("Report type") listing the country's reports by name in the page language, in the order `GET /reports` gives them (the built-in report first), with the chosen report selected and the chosen report's description, when it has one, as the select's helper text. The methods' section SHALL NOT contain the select. With one report, or while the reports are `null`, the page SHALL show neither the section nor the select. The select SHALL be disabled, and the section's content faded, when the step is. Where the upload step is embedded in another card instead of a page, it SHALL show the select first, above the methods.

Choosing a report SHALL make it the flow's chosen report (`report-types`, "The web keeps the chosen report"): the listed files SHALL be read again with its fields, drawn farms SHALL be checked again (`manual-farm-entry`, "A drawn farm is checked again when the fields change"), and the step's templates and examples SHALL follow its fields. Choosing it SHALL NOT clear the list.

#### Scenario: One report

- **WHEN** CO has only the EUDR report
- **THEN** the upload page shows no «¿Qué tipo de informe quieres generar?» section and no «Tipo de informe» select

#### Scenario: Two reports

- **WHEN** CO has EUDR and `organico` («Orgánico», description «Para certificación orgánica.»)
- **THEN** the upload page shows the section «¿Qué tipo de informe quieres generar?» before «¿Cómo tienes tus polígonos o puntos?», and inside it «Tipo de informe» with «Debida diligencia EUDR» selected and the EUDR description under it, whose options are «Debida diligencia EUDR» and «Orgánico», in that order

#### Scenario: The methods card no longer holds the select

- **WHEN** CO has two reports
- **THEN** the section «¿Cómo tienes tus polígonos o puntos?» has no «Tipo de informe» select

#### Scenario: Choosing a report

- **WHEN** the user chooses «Orgánico» with an Excel listed
- **THEN** the select shows «Orgánico» and «Para certificación orgánica.», the Excel is read again with `organico`'s fields, and the list keeps the Excel

#### Scenario: English

- **WHEN** the page is in English and CO has two reports
- **THEN** the section is titled "Which type of report do you want to create?", the select is labelled "Report type" and its options use the reports' English names

### Requirement: The upload says when it is over the limits

When `POST /farms/parse` refuses the farms with `too_many_farms`, `area_over_limit`,
`too_many_vertices` or `extent_over_limit` (see `farm-geometry`, "A parse request has an upper limit on
farms, area and vertices"), the upload page SHALL show, in its error notice, a message
in the page's language, never the API's English `message`. The message SHALL name the
farm by its ID when the refusal carries one, and SHALL state the limit with its
thousands grouped as the page's language writes them. Every code SHALL have a message
in Spanish and in English.

#### Scenario: A farm over the area limit, in Spanish

- **WHEN** `POST /farms/parse` refuses with `area_over_limit` for farm `F08` and
  `maxHa` 10000, on a page in Spanish
- **THEN** the notice reads «La parcela F08 supera el máximo de 10.000 ha.»

#### Scenario: A farm with too many vertices, in English

- **WHEN** `POST /farms/parse` refuses with `too_many_vertices` for farm `F08` and
  `maxVertices` 50000, on a page in English
- **THEN** the notice reads "The polygon of farm F08 has more than 50,000 vertices."

#### Scenario: A farm that spans too far, in Spanish and in English

- **WHEN** `POST /farms/parse` refuses with `extent_over_limit` for farm `F08` and
  `maxKm` 1000, on a page in Spanish or in English
- **THEN** the notice reads «La parcela F08 se extiende más de 1.000 km de lado a lado.»
  or "Farm F08 spans more than 1,000 km across."

#### Scenario: Too many farms

- **WHEN** `POST /farms/parse` refuses with `too_many_farms` and `max` 5000, on a page
  in Spanish
- **THEN** the notice reads «Puedes subir hasta 5.000 parcelas a la vez. Sube las
  parcelas en partes.»

