## MODIFIED Requirements

### Requirement: The upload is a list of farms from several sources

The upload step of "Polygon validation" and "Deforestation analysis" SHALL build one list of farms from any mix of sources: Excel files, geo files (each one with or without an Excel joined to it), and farms added manually.

The list SHALL show **one block per file**, in the order the files were added, and one block "Dibujo" ("Drawing") with the farms added manually, after the files, in the order they were drawn. A block SHALL hold the file's header (see "The list summarizes what will be uploaded"), its errors panel when open, and a table with **one row per farm** of that block. The columns SHALL be ID, Productor, Cultivo, Producción (with its unit), Tipo (polygon or point) and Estado (see "Rows with problems are marked in the list"); the upload list SHALL NOT have an Origen column, since the block names the file. Each table SHALL be named after its block ("Parcelas de <archivo>", or "Parcelas dibujadas"). A farm without an ID SHALL show "—". The area SHALL NOT be shown before the validation, since the API computes it. Every row SHALL have a delete button. A manual farm's row SHALL also have its edit button. A long table SHALL scroll inside its block, so the step's button stays reachable, and from 100 rows on only the rows in view SHALL be in the page.

Deleting a row SHALL remove only that farm. Removing a file from its block SHALL remove all its rows. A row deleted from a file SHALL stay deleted when the file is read again, for example after the country changes. A file left with no rows SHALL leave the list.

The processing SHALL start only when the user presses the step's button: all the listed farms are then sent together, in list order, as one upload. The button SHALL be disabled while the list is empty.

A file's farms are checked against the country selected when it is read. If the user changes the country while the list has files, the step SHALL read them again against the new country, so a file with farms in another country stops being uploadable. A file is also read with the selected country's upload fields: after a country change, the step SHALL wait for the new country's fields and read the files again with them, and the list SHALL count as being read, so it can't be sent, until then. If the fields can't be loaded, the files SHALL be read with the core rules only. Manual farms SHALL stay as they are. A source the user edits while the files are being read again SHALL keep the edit, for example an Excel detached, a manual farm saved or removed, or a row deleted. An edited file SHALL still be checked against the new country before the list can be uploaded.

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

### Requirement: Each farm keeps its origin

`POST /farms/parse` SHALL accept an optional `origin` per farm, and SHALL return it unchanged in that farm's `FarmData`. A farm sent without one SHALL come back with `origin` null. The `origin` SHALL hold:
- the upload method: `excel`, `geoFile`, `geoFileWithExcel` or `manual`;
- the file's name, null for a manual farm. A geo file joined to an Excel SHALL name the geo file.

The web SHALL send each farm's origin. It SHALL show it as Origen in the results: the file's name, or "Dibujo" for a manual farm. The upload list SHALL NOT show it as a column: each farm's file names its block. The API SHALL NOT store the origin or write it to the usage events. A file name longer than 255 characters SHALL be rejected with a 422, like any other body that breaks the model.

#### Scenario: The origin comes back from the parser

- **WHEN** the web sends a farm with `origin` `{"method": "geoFile", "fileName": "fincas.kml"}`
- **THEN** `/farms/parse` returns that farm with the same `origin`, and its Origen in the results reads "fincas.kml"

#### Scenario: A client that doesn't send it

- **WHEN** a farm is sent without `origin`
- **THEN** it is parsed as before, with `origin` null, and its Origen shows "—"

#### Scenario: The upload list

- **WHEN** the user drops `fincas.xlsx`
- **THEN** its rows sit in the block named `fincas.xlsx` and the table has no Origen column

### Requirement: Rows with problems are marked in the list

Each row of the upload list SHALL show its state in the Estado column: "Válida" ("Valid") when its file can be uploaded; "Con error" ("Error") when it has problems of its own (see "Deleting a row drops its problems"); "Excluida" ("Excluded") when it has none but its file can't be uploaded, since a file with any error uploads none of its farms. A drawn farm SHALL be "Válida". The Spanish states SHALL be feminine, after "parcela".

A row with problems of its own SHALL also show an icon in its ID cell: the warning icon of the file headers when the row only lacks mandatory data, and their error icon otherwise. Hovering or focusing the icon SHALL show the row's problems, the other-country message first. The icon SHALL be reachable with the keyboard and SHALL have an accessible name with the farm's name and its problems, in the user's language. The row SHALL be tinted with the warning background when it only lacks mandatory data, and with the error background otherwise. An "Excluida" row SHALL be drawn in the muted text colour, which keeps AA contrast. A row without problems of its own, a drawn farm, and a row of an Excel joined to a geo file SHALL show no icon and no tint. A deleted row's problems SHALL never be shown on another row.

#### Scenario: Excel row with malformed coordinates

- **WHEN** the user drops an Excel of 3 farms whose second farm has malformed coordinates
- **THEN** only the second farm's row shows the error icon, the error tint and "Con error", focusing the icon shows the coordinates error, and the other two rows read "Excluida" in the muted colour

#### Scenario: Feature missing data

- **WHEN** the user drops a GeoJSON whose second feature lacks the producer name
- **THEN** that row shows the warning icon and the warning tint, and its tooltip names the missing attribute

#### Scenario: After deleting a row

- **WHEN** the user deletes the second farm of that Excel
- **THEN** the other two rows read "Válida", with no icon and no tint

#### Scenario: A valid file and a drawn farm

- **WHEN** the list has a valid Excel and a drawn farm
- **THEN** every row reads "Válida"

### Requirement: Deleting a row drops its problems

The problems found in one row of a file SHALL belong to that row: an Excel row's validation errors, a geo file feature's problems when its farms are read from its attributes, and a row that declares a country other than the selected one. Deleting the row SHALL drop its problems. A file's problems SHALL be its whole-file problems plus the problems of its rows still in the list. When none is left, the file SHALL stop being marked, SHALL leave the count of sources with problems, and SHALL be uploadable.

A geo file's missing data SHALL count only its features still in the list.

A row's problems SHALL stay dropped when the file is read again, for example after the country changes.

Whole-file problems SHALL stay until the file is removed or fixed: a geo file the API rejected, an Excel without coordinates, and a geo file whose joined Excel was rejected or didn't match it.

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
