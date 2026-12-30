## MODIFIED Requirements

### Requirement: The upload template is generated from the country's fields

The upload template SHALL be generated in the browser from a country's upload fields (`GET /fields`), a language and a variant: method 1's, with the coordinate columns, or method 3's, without them.

- Row 1 SHALL mark each required column with "OBLIGATORIO" (es) or "MANDATORY" (en): always the producer; the three coordinate columns in method 1's template; the ID in method 3's; and the column of each builtin or custom field whose `required` is true (both columns of a required `production`). The document columns SHALL never be marked.
- Row 2 SHALL hold one header per column of each enabled field, in the order of the fields: the field's label in the language for a single-column field, and the fixed header of each column for production, coordinates and documents. The Spanish header of the coordinates column SHALL be "Coordenadas parcela".
- Row 3 SHALL hold an example: the fixed one for the core and builtin columns, and for a custom field its example in the language, or else a hint for its type (`dd/mm/aaaa` or `dd/mm/yyyy` for a date).
- A disabled field SHALL have no column; a disabled `production` has neither the quantity nor the unit column, and a disabled `productionDate` has no end-date column either.
- The date columns, a custom date field's included, SHALL be formatted as text from row 3 down, so a typed date stays as written.

The file SHALL be named `m1-upload-file-template-<cc>-<lang>.xlsx`, or `m1-upload-file-template-geo-<cc>-<lang>.xlsx` for method 3, with the country code in lower case. With the default configuration, the generated templates SHALL have the same rows 1 to 3 as the default template fixtures (`src/test/fixtures/upload-templates/`), column for column.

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
