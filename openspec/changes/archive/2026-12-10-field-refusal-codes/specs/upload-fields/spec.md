## ADDED Requirements

### Requirement: Coded refusals of the field admin routes

When `POST /admin/fields` or `PUT /admin/fields/{key}` refuses a label, or `POST /admin/fields` refuses a field over the cap of 10, the response SHALL be 400 with `detail` an object `{ "code", "message", "params" }`: `code` names the rule, `message` is the English sentence the route answered before this requirement, and `params` carries what the admin needs to understand it. The codes and their params SHALL be:

- `label_line_break`: no params.
- `label_fixed_header`: `field` (the key of the field whose fixed template header the label equals) and `name` (that header as the reader spells it).
- `label_geo_name`: `field` and `name` (the geo file name, as the import spells it).
- `label_export_name`: `name` (the property or header the exports write on their own).
- `label_used`: `field` (the key of the field whose label it repeats).
- `label_is_key`: `field` (the custom field whose key it equals).
- `custom_fields_cap`: `max` (10).

Every other refusal of the field admin routes SHALL keep its string `detail`. Both routes SHALL declare the 400 response in the OpenAPI, with `detail` either that object or a string.

#### Scenario: A label that is a geo file name

- **WHEN** a CO admin creates a field labelled «CANTIDAD» / «Quantity»
- **THEN** the response is 400 with `detail.code` `label_geo_name`, `detail.params` `{"field": "production", "name": "CANTIDAD"}`, and `detail.message` «The label is a geo file attribute name of field 'production'»

#### Scenario: Repeated label on edit

- **WHEN** CO has the custom fields `lote` and `certificac` («Certificación RFA» / «RFA certification») and a CO admin renames `lote` to «Certificación RFA»
- **THEN** the response is 400 with `detail.code` `label_used` and `detail.params.field` `certificac`

#### Scenario: Cap reached

- **WHEN** CO has 10 custom fields and a CO admin creates another
- **THEN** the response is 400 with `detail.code` `custom_fields_cap` and `detail.params.max` 10

#### Scenario: A refusal the UI prevents keeps its text

- **WHEN** a CO admin sends a type change for `lote`
- **THEN** the response is 400 with a string `detail`

### Requirement: Translated field refusals

When saving the field form is refused with a coded `detail` of «Coded refusals of the field admin routes», the form SHALL show «No se pudo guardar el campo.» followed by the code's own sentence in the admin's language, without the API's English message. A `field` param SHALL be shown as that field's label in the admin's language, taken from the country's fields the page loaded; a key the page doesn't know SHALL be shown as it is. A `name` param SHALL be shown as the API sent it. A refusal without a code, or with a code the web doesn't know, SHALL be shown as before: the translated sentence and the API's reason. Every sentence SHALL be in `es` and `en`.

#### Scenario: Geo file name in Spanish

- **WHEN** a CO admin, with the admin in Spanish, creates a field labelled «CANTIDAD» and the API answers `label_geo_name` with `field` `production` and `name` `CANTIDAD`
- **THEN** the form says «No se pudo guardar el campo. «CANTIDAD» es el nombre con que la app lee «Producción» en los archivos geográficos. Elige otro nombre.», with no English text

#### Scenario: Repeated label in English

- **WHEN** the admin is in English, CO has the custom field `certificac` («RFA certification»), and the API answers `label_used` with `field` `certificac`
- **THEN** the form says «The field couldn't be saved. The field «RFA certification» already uses this name. Choose another name.»

#### Scenario: Unknown code

- **WHEN** the API answers a coded `detail` whose code the web doesn't know
- **THEN** the form says the translated sentence and the API's English message, as before
