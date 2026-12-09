## ADDED Requirements

### Requirement: The Excel reader follows the country's fields

The Excel reader of methods 1 and 3 SHALL take the selected country's upload fields:

- a header SHALL be recognized by the fixed Spanish and English names of the core and builtin columns, by the country's current Spanish and English labels of `region` and `association`, and by a custom field's `key` or its Spanish and English labels, ignoring case, surrounding spaces and repeated inner spaces; a fixed name SHALL win over a label;
- the required columns SHALL be producer, crop type, production quantity and unit, and production date; the three coordinate columns in method 1 and the ID in method 3; plus each builtin or custom field whose `required` is true, and for `documents` at least one document link;
- a custom field's values SHALL go to the row's `attributes` under its `key`, and SHALL be left out when empty; a row without custom values SHALL have no `attributes`;
- a column of a disabled field, or of no known field, SHALL be ignored;
- the header row SHALL be read over the whole width of the sheet.

A required column missing from the file SHALL be one error of the file that names the column in the page's language and asks to download the updated template; it SHALL NOT also be reported on each row. An Excel without any coordinates on method 1 SHALL keep its message pointing to method 3 instead.

A custom value SHALL be checked as `POST /farms/parse` checks it, and each problem SHALL be an error of its row that names the field's label and the row: a required field left empty; a `number` that is neither a number cell nor text in the page locale's number format; a `date` that isn't `dd/mm/aaaa` or `aaaa-mm-dd` or doesn't exist; a `link` that isn't an `http` or `https` URL with a host; a `text` longer than 500 characters once trimmed, or any value longer than 2048. A date cell SHALL be sent as `yyyy-mm-dd`, and a number cell of a `text` or `link` field as its text.

With the default configuration, a file SHALL be read exactly as before per-country fields.

#### Scenario: Today's Excel with the default configuration

- **WHEN** EC has no `fields.json` and the user drops an Excel filled from the static Spanish template
- **THEN** its farms are read with the same values and errors as before, and none has `attributes`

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

## MODIFIED Requirements

### Requirement: The upload is a list of farms from several sources

The upload step of "Polygon validation" and "Deforestation analysis" SHALL build one list of farms from any mix of sources: Excel files, geo files (each one with or without an Excel joined to it), and farms added manually.

The list SHALL show **one row per farm**, in list order. The columns SHALL be ID, Productor, Cultivo, Producción (with its unit), Tipo (polygon or point) and Origen. A farm without an ID SHALL show "—". The area SHALL NOT be shown before the validation, since the API computes it. Every row SHALL have a delete button. A manual farm's row SHALL also have its edit button. Above the rows, the list SHALL show a notice for each file with problems or actions, as the summary requirement says. A long list SHALL scroll inside its section, so the step's button stays reachable.

Deleting a row SHALL remove only that farm. Removing a file from its notice SHALL remove all its rows. A row deleted from a file SHALL stay deleted when the file is read again, for example after the country changes. A file left with no rows SHALL leave the list.

The processing SHALL start only when the user presses the step's button: all the listed farms are then sent together, in list order, as one upload. The button SHALL be disabled while the list is empty.

A file's farms are checked against the country selected when it is read. If the user changes the country while the list has files, the step SHALL read them again against the new country, so a file with farms in another country stops being uploadable. A file is also read with the selected country's upload fields: after a country change, the step SHALL wait for the new country's fields and read the files again with them, and the list SHALL count as being read, so it can't be sent, until then. If the fields can't be loaded, the files SHALL be read with the core rules only. Manual farms SHALL stay as they are. A source the user edits while the files are being read again SHALL keep the edit, for example an Excel detached, a manual farm saved or removed, or a row deleted. An edited file SHALL still be checked against the new country before the list can be uploaded.

#### Scenario: A file and two drawn farms

- **WHEN** the user drops a KMZ of 12 farms and adds 2 farms manually
- **THEN** the list shows 14 rows, 12 with the KMZ as their origin and 2 drawn ones, and pressing the button validates the 14 farms together

#### Scenario: Dropping a file doesn't start the processing

- **WHEN** the user drops the Excel template
- **THEN** one row per farm appears in the list and nothing is sent until the user presses the button

#### Scenario: Deleting one farm of an Excel

- **WHEN** the user deletes the row of farm F2 from an Excel of 5 farms
- **THEN** the list keeps the other 4 farms of that Excel, and pressing the button sends those 4

#### Scenario: A deleted row stays deleted after the country changes

- **WHEN** the user deletes a row of a geo file and then picks another country in the header
- **THEN** the file is read again against the new country and the deleted row doesn't come back

#### Scenario: Deleting the last row of a file

- **WHEN** the user deletes the only row left of an Excel
- **THEN** the Excel leaves the list, along with its notice

#### Scenario: Removing a source

- **WHEN** the user removes a file from its notice
- **THEN** all its rows leave the list, and the other sources stay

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
