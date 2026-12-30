## MODIFIED Requirements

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
