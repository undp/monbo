## MODIFIED Requirements

### Requirement: The upload template is generated from the country's fields

The upload template SHALL be generated in the browser from a country's upload fields (`GET /fields`), a language and a variant: method 1's, with the coordinate columns, or method 3's, without them.

- Row 1 SHALL mark each required column with "OBLIGATORIO" (es) or "MANDATORY" (en): always the producer; the three coordinate columns in method 1's template; the ID in method 3's; and the column of each builtin or custom field whose `required` is true (both columns of a required `production`). The document columns SHALL never be marked as required.
- Row 1 SHALL also mark each column of a field whose effective `eudr` is true with "EUDR", in both languages: "OBLIGATORIO · EUDR" / "MANDATORY · EUDR" over a required one and "EUDR" alone over an optional one. The producer and, in method 1's template, the three coordinate columns SHALL always carry it. A disabled field has no column and so no mark.
- Row 2 SHALL hold one header per column of each enabled field, in the order of the fields: the field's label in the language for a single-column field, and the fixed header of each column for production, coordinates and documents. The Spanish header of the coordinates column SHALL be "Coordenadas parcela".
- Row 3 SHALL hold an example: the fixed one for the core and builtin columns, and for a custom field its example in the language, or else a hint for its type (`dd/mm/aaaa` or `dd/mm/yyyy` for a date).
- A disabled field SHALL have no column; a disabled `production` has neither the quantity nor the unit column, and a disabled `productionDate` has no end-date column either.
- The date columns, a custom date field's included, SHALL be formatted as text from row 3 down, so a typed date stays as written.

The file SHALL be named `m1-upload-file-template-<cc>-<lang>.xlsx`, or `m1-upload-file-template-geo-<cc>-<lang>.xlsx` for method 3, with the country code in lower case. With the default configuration, the generated templates SHALL have the same rows 2 and 3 as the default template fixtures (`src/test/fixtures/upload-templates/`), column for column, and the same row 1 with " · EUDR" added over the producer, the coordinate columns (method 1), the production date, the production quantity and unit, and the crop type. The fixtures stay the templates served before per-country fields; they are not regenerated. The Excel examples built from the template carry the same rows 1 to 3.

#### Scenario: A country with a required custom field

- **WHEN** CO's fields include the custom field `rfa` labelled "Certificación RFA", required, not marked for the EUDR and without an example, after `association`, and CO's template is generated for method 1 in Spanish
- **THEN** it has a "Certificación RFA" column after "Asociación", marked "OBLIGATORIO", with "Texto" in row 3

#### Scenario: An optional field marked for the EUDR

- **WHEN** CO marks the optional `region` with `eudr: true` and CO's template is generated in Spanish
- **THEN** row 1 over "Región" reads "EUDR"

#### Scenario: A required field marked for the EUDR

- **WHEN** CO's `cropType` is required and marked for the EUDR, and CO's template is generated in English
- **THEN** row 1 over "Crop type" reads "MANDATORY · EUDR"

#### Scenario: The producer and the coordinates are always marked

- **WHEN** any country's method 1 template is generated in Spanish
- **THEN** row 1 over "Nombre productor" and over each coordinate column reads "OBLIGATORIO · EUDR"

#### Scenario: A disabled builtin

- **WHEN** CO's fields have `region` disabled
- **THEN** neither of CO's templates has a "Región" column

#### Scenario: Optional and disabled production fields

- **WHEN** CO's fields have `cropType` enabled, not required and not marked for the EUDR, and `production` and `productionDate` disabled
- **THEN** CO's Spanish method 1 template has a "Tipo de cultivo" column with no mark in row 1, and no "Fecha producción", "Fecha fin producción", "Cantidad producción" or "Unidad cantidad producción" column

#### Scenario: The documents are never marked

- **WHEN** any country's template is generated
- **THEN** no document column is marked "OBLIGATORIO" or "EUDR"

#### Scenario: A renamed builtin

- **WHEN** CO's fields label `association` "Cooperativa" in Spanish
- **THEN** CO's Spanish template has the header "Cooperativa" in the position of `association`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` gets its templates generated in either language
- **THEN** their rows 2 and 3 equal those of the default template fixtures, and row 1 equals the fixture's with " · EUDR" added over the default EUDR columns

#### Scenario: The Spanish coordinates header

- **WHEN** any country's method 1 template is generated in Spanish
- **THEN** its coordinates column's header is "Coordenadas parcela"

## ADDED Requirements

### Requirement: The upload step warns about farms without EUDR data

The upload step (the one component both upload pages share: module 1's and the territorial analysis') SHALL show a warning above the list of loaded farms when at least one farm that would be sent lacks data of a field marked for the EUDR. It SHALL count the farms of the sources that can be uploaded, and check each enabled builtin or custom field whose effective `eudr` is true: a builtin is missing when any of its columns is empty (`production` when its quantity or its unit is), a custom field when its value in `attributes` is empty. Core fields SHALL NOT be checked: a farm that can be uploaded always has its producer and coordinates.

- The warning SHALL say how many farms lack EUDR data and, for each such field in the country's order, its label in the page language and how many farms lack it: «3 parcelas sin datos necesarios para la EUDR: Producción (2), Fecha producción (1). Puedes continuar igual; complétalos si vas a declarar estas parcelas en la debida diligencia EUDR.» A farm missing several fields SHALL count once in the total.
- The warning SHALL NOT block anything: the step's button, its footer reason and every source's status SHALL be as without it. It SHALL NOT be shown when no farm lacks EUDR data, while the country's fields are `null`, or when the list is empty.
- It SHALL be announced politely (a status, not an alert) and SHALL fit a phone's width.
- The warning exists only in the upload step: the PDF report, the exports and the usage events SHALL NOT change.

#### Scenario: Farms without production

- **WHEN** CO made `productionDate` and `production` optional, keeping their EUDR mark, and the list holds an Excel with 3 farms, 2 without production quantity and 1 without production date
- **THEN** the step shows «3 parcelas sin datos necesarios para la EUDR: Fecha producción (1), Producción (2). …» and its button stays enabled

#### Scenario: A custom field marked for the EUDR

- **WHEN** CO marks the optional custom field "Certificación RFA" for the EUDR and one listed farm has no value for it
- **THEN** the warning names «Certificación RFA (1)»

#### Scenario: Every farm has its EUDR data

- **WHEN** every listed farm has a value for every field marked for the EUDR
- **THEN** the step shows no EUDR warning

#### Scenario: A field not marked for the EUDR

- **WHEN** CO's `cropType` is optional and not marked for the EUDR and no listed farm has a crop type
- **THEN** the step shows no EUDR warning

#### Scenario: A source that can't be uploaded

- **WHEN** a listed file can't be uploaded (a missing required column) and its farms lack the production date
- **THEN** its farms don't count in the EUDR warning
