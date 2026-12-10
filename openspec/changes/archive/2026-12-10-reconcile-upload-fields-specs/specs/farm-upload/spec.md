## MODIFIED Requirements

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

- **WHEN** EC has no `fields.json` and the user drops an Excel filled from the default Spanish template (`src/test/fixtures/upload-templates/`)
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


### Requirement: The Excel examples are generated from the country's fields

Card 1's example and card 3's Excel example SHALL be generated in the browser from the selected country's upload fields and the page's language, like the template of the same method:
- rows 1 to 3 SHALL be that method's template for the country;
- from row 4, one row per example farm (five, four polygons and a point), with a value in every column of an enabled field that the example data has, and in every column of a required field;
- a custom field SHALL get a valid value for its type on every farm: for `text`, its example in the language when it has one of at most 500 characters, otherwise a fixed text; for `number`, a number cell; for `date`, the farm's production date; for `link`, an `https` URL;
- with the default configuration, the farms SHALL be read with the same values as the default example fixtures (`src/test/fixtures/upload-examples/`).

The download SHALL follow the selected country like the template's: disabled while its fields load; disabled, with one message per method saying to reload the page, when they can't be loaded. No Excel example SHALL be downloaded from a static file. The files SHALL be named `ejemplo-fincas-con-coordenadas-<cc>.xlsx` and `ejemplo-datos-produccion-por-id-<cc>.xlsx` in Spanish, and `example-farms-with-coordinates-<cc>.xlsx` and `example-production-data-by-id-<cc>.xlsx` in English, with the country code in lower case.

#### Scenario: A required field the example data leaves empty

- **WHEN** CO requires `association` and the user downloads card 1's example
- **THEN** every farm of the file has an association

#### Scenario: Custom fields of every type

- **WHEN** CO has required custom fields of type `text`, `number`, `date` and `link`, and the user drops card 3's KML and Excel examples on card 3
- **THEN** the five farms are added without errors, each with the four values in `attributes`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` is selected and the user downloads card 1's example in English
- **THEN** the browser saves `example-farms-with-coordinates-<cc>.xlsx`, whose farms are read as the default example fixture's

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 1's template and example are disabled, and the card shows one message saying to reload the page


