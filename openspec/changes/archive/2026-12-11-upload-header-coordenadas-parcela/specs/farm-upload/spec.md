## MODIFIED Requirements

### Requirement: Option 3 has its own Excel template

Card 3 SHALL offer a template for the production Excel (es and en) without the coordinate columns, where the ID column is mandatory. It SHALL keep the main template's other columns and headers, so the same reader takes it. It SHALL be generated from the selected country's fields like method 1's template.

#### Scenario: Downloading the option 3 template

- **WHEN** the user downloads the template from card 3
- **THEN** its headers are the main template's without "Formato coordenadas", "Tipo geometría" and "Coordenadas parcela", and its ID column is marked mandatory

#### Scenario: Option 3 template of a configured country

- **WHEN** CO's fields include a required custom field and the user downloads the template from card 3
- **THEN** it has that field's column marked mandatory, no coordinate columns, and its ID column marked mandatory

### Requirement: The upload template is generated from the country's fields

The upload template SHALL be generated in the browser from a country's upload fields (`GET /fields`), a language and a variant: method 1's, with the coordinate columns, or method 3's, without them.

- Row 1 SHALL mark each required column with "OBLIGATORIO" (es) or "MANDATORY" (en): always producer, production date, production quantity and unit, and crop type; the three coordinate columns in method 1's template; the ID in method 3's; a builtin or custom field whose `required` is true; for a required `documents`, the first document link.
- Row 2 SHALL hold one header per column of each enabled field, in the order of the fields: the field's label in the language for a single-column field, and the fixed header of each column for production, coordinates and documents. The Spanish header of the coordinates column SHALL be "Coordenadas parcela".
- Row 3 SHALL hold an example: the fixed one for the core and builtin columns, and for a custom field its example in the language, or else a hint for its type (`dd/mm/aaaa` or `dd/mm/yyyy` for a date).
- A disabled field SHALL have no column.
- The date columns, a custom date field's included, SHALL be formatted as text from row 3 down, so a typed date stays as written.

The file SHALL be named `m1-upload-file-template-<cc>-<lang>.xlsx`, or `m1-upload-file-template-geo-<cc>-<lang>.xlsx` for method 3, with the country code in lower case. With the default configuration, the generated templates SHALL have the same rows 1 to 3 as the default template fixtures (`src/test/fixtures/upload-templates/`), column for column.

#### Scenario: A country with a required custom field

- **WHEN** CO's fields include the custom field `rfa` labelled "Certificación RFA", required and without an example, after `association`, and CO's template is generated for method 1 in Spanish
- **THEN** it has a "Certificación RFA" column after "Asociación", marked "OBLIGATORIO", with "Texto" in row 3

#### Scenario: A disabled builtin

- **WHEN** CO's fields have `region` disabled
- **THEN** neither of CO's templates has a "Región" column

#### Scenario: A renamed builtin

- **WHEN** CO's fields label `association` "Cooperativa" in Spanish
- **THEN** CO's Spanish template has the header "Cooperativa" in the position of `association`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` gets its templates generated in either language
- **THEN** their rows 1 to 3 equal those of the default template fixtures

#### Scenario: The Spanish coordinates header

- **WHEN** any country's method 1 template is generated in Spanish
- **THEN** its coordinates column's header is "Coordenadas parcela"

### Requirement: The Excel reader follows the country's fields

The Excel reader of methods 1 and 3 SHALL take the selected country's upload fields:

- a header SHALL be recognized by the fixed Spanish and English names of the core and builtin columns, by their legacy names (the Spanish "coordenadas finca" of the coordinates column, printed by the templates before "Coordenadas parcela"), by the country's current Spanish and English labels of `region` and `association`, and by a custom field's `key` or its Spanish and English labels, ignoring case, surrounding spaces and repeated inner spaces; a fixed or legacy name SHALL win over a label;
- the required columns SHALL be producer, crop type, production quantity and unit, and production date; the three coordinate columns in method 1 and the ID in method 3; plus each builtin or custom field whose `required` is true, and for `documents` at least one document link;
- a custom field's values SHALL go to the row's `attributes` under its `key`, and SHALL be left out when empty; a row without custom values SHALL have no `attributes`;
- a column of a disabled field, or of no known field, SHALL be ignored;
- the header row SHALL be read over the whole width of the sheet.

A required column missing from the file SHALL be one error of the file that names the column in the page's language, as the current template prints it, and asks to download the updated template; it SHALL NOT also be reported on each row. An Excel without any coordinates on method 1 SHALL keep its message pointing to method 3 instead.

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
