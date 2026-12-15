## ADDED Requirements

### Requirement: The upload template is generated from the country's fields

The upload template SHALL be generated in the browser from a country's upload fields (`GET /fields`), a language and a variant: method 1's, with the coordinate columns, or method 3's, without them.

- Row 1 SHALL mark each required column with "OBLIGATORIO" (es) or "MANDATORY" (en): always producer, production date, production quantity and unit, and crop type; the three coordinate columns in method 1's template; the ID in method 3's; a builtin or custom field whose `required` is true; for a required `documents`, the first document link.
- Row 2 SHALL hold one header per column of each enabled field, in the order of the fields: the field's label in the language for a single-column field, and the fixed header of each column for production, coordinates and documents.
- Row 3 SHALL hold an example: the fixed one for the core and builtin columns, and for a custom field its example in the language, or else a hint for its type (`dd/mm/aaaa` or `dd/mm/yyyy` for a date).
- A disabled field SHALL have no column.
- The date columns, a custom date field's included, SHALL be formatted as text from row 3 down, so a typed date stays as written.

The file SHALL be named `m1-upload-file-template-<cc>-<lang>.xlsx`, or `m1-upload-file-template-geo-<cc>-<lang>.xlsx` for method 3, with the country code in lower case. With the default configuration, the generated templates SHALL have the same rows 1 to 3 as the templates before per-country fields, column for column.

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
- **THEN** their rows 1 to 3 equal those of the templates before per-country fields

## MODIFIED Requirements

### Requirement: Option 3 has its own Excel template

Card 3 SHALL offer a template for the production Excel (es and en) without the coordinate columns, where the ID column is mandatory. It SHALL keep the main template's other columns and headers, so the same reader takes it. It SHALL be generated from the selected country's fields like method 1's template.

#### Scenario: Downloading the option 3 template

- **WHEN** the user downloads the template from card 3
- **THEN** its headers are the main template's without "Formato coordenadas", "Tipo geometría" and "Coordenadas finca", and its ID column is marked mandatory

#### Scenario: Option 3 template of a configured country

- **WHEN** CO's fields include a required custom field and the user downloads the template from card 3
- **THEN** it has that field's column marked mandatory, no coordinate columns, and its ID column marked mandatory
