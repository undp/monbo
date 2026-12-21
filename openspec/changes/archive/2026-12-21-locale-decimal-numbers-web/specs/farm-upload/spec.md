## REMOVED Requirements

### Requirement: Text numbers are written with a decimal point

**Reason**: The user reverted to the page language's rule: in Spanish a comma separates decimals, in English a point (see "Text numbers follow the page language").

**Migration**: A file written for the other language is corrected by the user, guided by the row's error message.

## MODIFIED Requirements

### Requirement: The Excel reader follows the country's fields

The Excel reader of methods 1 and 3 SHALL take the selected country's upload fields:

- a header SHALL be recognized by the fixed Spanish and English names of the core and builtin columns, by their legacy names (the Spanish "coordenadas finca" of the coordinates column, printed by the templates before "Coordenadas parcela"), by the country's current Spanish and English labels of `region` and `association`, and by a custom field's `key` or its Spanish and English labels, ignoring case, surrounding spaces and repeated inner spaces; a fixed or legacy name SHALL win over a label;
- the required columns SHALL be producer, crop type, production quantity and unit, and production date; the three coordinate columns in method 1 and the ID in method 3; plus each builtin or custom field whose `required` is true, and for `documents` at least one document link;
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

#### Scenario: A custom number in the wrong format

- **WHEN** CO has the number field `peso`, the page is in English and a row has the text "1.234,5" in it
- **THEN** that row has an error naming the field, the value and the row, and saying that in English decimals are written with a point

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

## ADDED Requirements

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
