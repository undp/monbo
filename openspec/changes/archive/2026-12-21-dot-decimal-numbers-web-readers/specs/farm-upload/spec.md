## ADDED Requirements

### Requirement: Text numbers are written with a decimal point

The upload readers SHALL read a number written as text with one format in every page language, the one `POST /farms/parse` reads (see `upload-fields`, "Text numbers are written with a decimal point"): a point for decimals and an optional comma between thousands (`1234.5`, `1,234.5`, `3.50`). `1.200` SHALL be read as 1.2 and `1,200` as 1200, without an error.

In the production quantity, the area and each custom `number` field, a text value in any other format (`3,50`, `1.234,5`, `abc`) SHALL be an error of its row in the Excel reader (methods 1 and 3) and of its feature in a geo file (methods 2 and 3), naming the field, the value and the row or feature, and saying to write decimals with a point and, optionally, to separate thousands with a comma. A source with such an error SHALL NOT be uploadable. A number cell of an Excel and a number of a geo file's attributes SHALL be read as they are.

#### Scenario: The reported Excel

- **WHEN** the page is in Spanish and row 5 of an Excel has the text `"3.50"` in "Superficie [hectáreas]"
- **THEN** that row has no error and its farm is sent with the area `"3.50"`

#### Scenario: A decimal comma in an Excel

- **WHEN** the page is in Spanish and row 5 of an Excel has the text `"3,50"` in "Superficie [hectáreas]"
- **THEN** the source shows an error naming "Superficie [hectáreas]", the value `3,50` and row 5, saying to write decimals with a point, and can't be uploaded

#### Scenario: A point followed by three digits

- **WHEN** a GeoJSON's feature has `"productionQuantity": "1.200"`
- **THEN** that feature has no error and its farm is sent with that production quantity, which the API reads as 1.2

#### Scenario: A decimal comma in a Shapefile

- **WHEN** a Shapefile's feature has `CANTIDAD` `"1,5"` as text
- **THEN** that feature has an error naming the production quantity and the value `1,5`, saying to write decimals with a point

#### Scenario: A custom number in a geo file

- **WHEN** CO has the `number` custom field `peso` and a feature has `peso` `"2,5"`
- **THEN** that feature has the error naming the field's label and the value, and its farm has no `peso` attribute

#### Scenario: A number cell

- **WHEN** row 4 has the number cell 1200 in "Cantidad producción"
- **THEN** its farm is sent with the production quantity 1200 and no error

## MODIFIED Requirements

### Requirement: The Excel reader follows the country's fields

The Excel reader of methods 1 and 3 SHALL take the selected country's upload fields:

- a header SHALL be recognized by the fixed Spanish and English names of the core and builtin columns, by their legacy names (the Spanish "coordenadas finca" of the coordinates column, printed by the templates before "Coordenadas parcela"), by the country's current Spanish and English labels of `region` and `association`, and by a custom field's `key` or its Spanish and English labels, ignoring case, surrounding spaces and repeated inner spaces; a fixed or legacy name SHALL win over a label;
- the required columns SHALL be producer, crop type, production quantity and unit, and production date; the three coordinate columns in method 1 and the ID in method 3; plus each builtin or custom field whose `required` is true, and for `documents` at least one document link;
- a custom field's values SHALL go to the row's `attributes` under its `key`, and SHALL be left out when empty; a row without custom values SHALL have no `attributes`;
- a column of a disabled field, or of no known field, SHALL be ignored;
- the header row SHALL be read over the whole width of the sheet.

A required column missing from the file SHALL be one error of the file that names the column in the page's language, as the current template prints it, and asks to download the updated template; it SHALL NOT also be reported on each row. An Excel without any coordinates on method 1 SHALL instead be left out of the list with the offer to use it in method 3 (see "An Excel without coordinates offers method 3"), not with a missing column per row.

A custom value SHALL be checked as `POST /farms/parse` checks it, and each problem SHALL be an error of its row that names the field's label and the row: a required field left empty; a `number` that is neither a number cell nor text written with a decimal point (see "Text numbers are written with a decimal point"); a `date` that isn't `dd/mm/aaaa` or `aaaa-mm-dd` or doesn't exist; a `link` that isn't an `http` or `https` URL with a host; a `text` longer than 500 characters once trimmed, or any value longer than 2048. A date cell SHALL be sent as `yyyy-mm-dd`, and a number cell of a `text` or `link` field as its text.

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

- **WHEN** CO has the number field `peso`, the page is in Spanish or in English, and a row has the text "1.234,5" in it
- **THEN** that row has an error naming the field, the value and the row, and saying to write decimals with a point

## REMOVED Requirements

### Requirement: Ambiguous text numbers are rejected

**Reason**: Text numbers now follow one rule in every language (a point for decimals, a comma between thousands), so `1.200` and `1,200` are no longer ambiguous: product decision to keep a single convention without exceptions.

**Migration**: `1.200` is read as 1.2 and `1,200` as 1200. Users who meant 1200 write `1200` or `1,200`; the template's example row shows the format.

### Requirement: A geo file's mixed column keeps the ambiguity check

**Reason**: Without the ambiguity rule there is nothing to keep: a mixed column's `"1.234"` is read as 1.234, which is what the file wrote.

**Migration**: None needed.
