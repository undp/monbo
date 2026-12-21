## ADDED Requirements

### Requirement: Text numbers are written with a decimal point

`POST /farms/parse` SHALL read a number sent as text (the production quantity, the area and each custom `number` value) with one format in every locale: after removing spaces, an optional `-`, digits, optionally grouped by `,` in threes, and an optional `.` followed by digits (`1234.5`, `1,234.5`, `3.50`, `-2.5`). A comma SHALL only separate thousands and SHALL be removed; a point SHALL be the decimal separator. `1.200` SHALL be read as 1.2 and `1,200` as 1200. A JSON number SHALL be taken as it is.

A text number in any other format (`3,50`, `1.234,5`, `1,23`, `abc`) SHALL be answered with 400, never 500, with a message that names the data (the production quantity, the area, or the custom field as in "The parse route validates each farm against its country's fields"), quotes the value and says to write decimals with a point and, optionally, a comma between thousands. The `locale` query parameter SHALL only choose the language of the field labels in messages.

#### Scenario: The reported area

- **WHEN** a farm of CO is sent with `locale=es` and `area` `"3.50"`
- **THEN** the API answers 200 and the farm's declared area is 3.5 ha

#### Scenario: Thousands with a comma in both languages

- **WHEN** a farm is sent with `productionQuantity` `"1,234.5"`, once with `locale=es` and once with `locale=en`
- **THEN** both answers have the production quantity 1234.5

#### Scenario: A point followed by three digits

- **WHEN** a farm is sent with `locale=es` and `productionQuantity` `"1.200"`
- **THEN** its production quantity is 1.2

#### Scenario: A decimal comma

- **WHEN** a farm is sent with `locale=es` and `area` `"3,50"`
- **THEN** the API answers 400 and the message names the area, quotes `3,50` and says to write decimals with a point

## MODIFIED Requirements

### Requirement: Custom values travel in attributes

`InputFarmData` SHALL accept an optional `attributes` object that maps a custom field's `key` to a string, a number or null. Any other value (a boolean, a list, an object) SHALL be rejected by the contract.

Every `FarmData` SHALL carry `attributes`, required in the OpenAPI, with only the farm's non-empty values of its country's enabled custom fields, in the order of the country's fields:

- a `number` field SHALL be a float;
- a `date` field SHALL be a `yyyy-mm-dd` string;
- a `text` or `link` field SHALL be the string without surrounding whitespace.

A missing key, a null value and a blank string SHALL be empty. With no custom value, `attributes` SHALL be `{}`.

#### Scenario: Normalized values

- **WHEN** CO has the custom fields `lote` (text), `peso` (number), `cosecha` (date) and `cert` (link), and a farm of CO is sent with `locale=es` and `attributes` `{"lote": " L-204 ", "peso": "1,234.5", "cosecha": "15/03/2024", "cert": "https://example.org/c.pdf"}`
- **THEN** its `FarmData` has `attributes` `{"lote": "L-204", "peso": 1234.5, "cosecha": "2024-03-15", "cert": "https://example.org/c.pdf"}`

#### Scenario: No custom values

- **WHEN** a farm is sent without `attributes`
- **THEN** its `FarmData` has `attributes` `{}`

#### Scenario: Empty values are left out

- **WHEN** a farm of CO is sent with `attributes` `{"lote": "  ", "peso": null}` and neither field is required
- **THEN** its `FarmData` has `attributes` `{}`

### Requirement: The parse route validates each farm against its country's fields

`POST /farms/parse` SHALL validate each farm against the effective fields of the farm's `country`, as `GET /fields` returns them (the default configuration in the flat layout, for an unregistered or disabled country, and for a missing or invalid `fields.json`). It SHALL answer 400, with a message that names the farm's ID and the field (its key and its label in the request's locale), when:

- a builtin field whose effective `required` is true is empty: `region` or `association` null, missing or blank, or `documents` an empty list;
- a custom field whose effective `required` is true is empty;
- `attributes` has more than 10 entries, or a key that is neither one of the country's custom fields nor the key of one it deleted;
- a custom value doesn't match its field's type:
  - `number`: a JSON number, or a string written with a point for decimals and an optional comma between thousands, whatever the request's locale (as the production quantity is read, see "Text numbers are written with a decimal point"); it SHALL be finite;
  - `date`: a string in the production-date formats (`yyyy-mm-dd` or `dd/mm/yyyy`) naming a day that exists;
  - `link`: a string that is an `http` or `https` URL with a host;
  - `text`: a string;
- a custom string value is longer than its cap: 500 characters for `text` once trimmed, and 2048 characters for any other value as sent.

The value of a deleted key SHALL be dropped from the farm, as a disabled field's, so a page loaded before the deletion still uploads. The core fields SHALL be validated as before this requirement. Invalid user input SHALL never make the route answer 500.

#### Scenario: A builtin made required

- **WHEN** CO's `fields.json` has `region` with `required: true`, and a farm `F01` of CO is sent without `region`
- **THEN** the API answers 400 and the message names `F01` and `region`

#### Scenario: A country without fields.json

- **WHEN** the same farm is sent with country EC, registered without a `fields.json`
- **THEN** the API answers 200, as before per-country fields

#### Scenario: A required custom field is missing

- **WHEN** CO has the custom field `lote` with `required: true`, and a farm `F02` of CO is sent with `attributes` `{"lote": ""}`
- **THEN** the API answers 400 and the message names `F02` and `lote`

#### Scenario: An unknown key

- **WHEN** a farm `F03` of CO is sent with `attributes` `{"color": "rojo"}` and CO has no custom field `color`
- **THEN** the API answers 400 and the message names `F03` and `color`

#### Scenario: A deleted key

- **WHEN** CO deleted the custom field `certificac` and a farm of CO is sent with `attributes` `{"certificac": "RFA-1"}`
- **THEN** the API answers 200 and the farm's `attributes` doesn't have `certificac`

#### Scenario: A number with a decimal comma

- **WHEN** CO has the number field `peso`, and a farm `F04` of CO is sent with `locale=es` and `attributes` `{"peso": "1.234,5"}`
- **THEN** the API answers 400 and the message names `F04` and `peso`

#### Scenario: A number in the wrong locale

- **WHEN** CO has the number field `peso`, and a farm `F04` of CO is sent with `locale=en` and `attributes` `{"peso": "1.234,5"}`
- **THEN** the API answers 400 and the message names `F04` and `peso`

#### Scenario: A link that is not http

- **WHEN** CO has the link field `cert`, and a farm `F05` of CO is sent with `attributes` `{"cert": "javascript:alert(1)"}`
- **THEN** the API answers 400 and the message names `F05` and `cert`

#### Scenario: A date that doesn't exist

- **WHEN** CO has the date field `cosecha`, and a farm `F06` of CO is sent with `attributes` `{"cosecha": "31/02/2024"}`
- **THEN** the API answers 400 and the message names `F06` and `cosecha`

#### Scenario: A number too large

- **WHEN** CO has the number field `peso`, and a farm of CO is sent with `peso` a JSON integer of 400 digits, or a string of 400 digits
- **THEN** the API answers 400, not 500
