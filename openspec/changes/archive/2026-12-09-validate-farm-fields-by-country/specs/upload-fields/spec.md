## ADDED Requirements

### Requirement: Custom values travel in attributes

`InputFarmData` SHALL accept an optional `attributes` object that maps a custom field's `key` to a string, a number or null. Any other value (a boolean, a list, an object) SHALL be rejected by the contract.

Every `FarmData` SHALL carry `attributes`, required in the OpenAPI, with only the farm's non-empty values of its country's enabled custom fields, in the order of the country's fields:

- a `number` field SHALL be a float;
- a `date` field SHALL be a `yyyy-mm-dd` string;
- a `text` or `link` field SHALL be the string without surrounding whitespace.

A missing key, a null value and a blank string SHALL be empty. With no custom value, `attributes` SHALL be `{}`.

#### Scenario: Normalized values

- **WHEN** CO has the custom fields `lote` (text), `peso` (number), `cosecha` (date) and `cert` (link), and a farm of CO is sent with `locale=es` and `attributes` `{"lote": " L-204 ", "peso": "1.234,5", "cosecha": "15/03/2024", "cert": "https://example.org/c.pdf"}`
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
- `attributes` has more than 10 entries, or a key that is not one of the country's custom fields;
- a custom value doesn't match its field's type:
  - `number`: a JSON number, or a string the request's locale reads as a number (as the production quantity is read); it SHALL be finite;
  - `date`: a string in the production-date formats (`yyyy-mm-dd` or `dd/mm/yyyy`) naming a day that exists;
  - `link`: a string that is an `http` or `https` URL with a host;
  - `text`: a string;
- a custom string value is longer than its cap: 500 characters for `text` once trimmed, and 2048 characters for any other value as sent.

The core fields SHALL be validated as before this requirement. Invalid user input SHALL never make the route answer 500.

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

### Requirement: Disabled fields are dropped from the farm

A disabled builtin or custom field SHALL never make `POST /farms/parse` answer 400, whatever its value. Its value SHALL be dropped: a disabled `region` or `association` SHALL come back null, disabled `documents` SHALL come back `[]` without their links being checked, and a disabled custom key SHALL be left out of `attributes`.

#### Scenario: A disabled builtin

- **WHEN** CO's `fields.json` has `documents` with `enabled: false`, and a farm of CO is sent with a document whose URL is `ftp://example.org/a`
- **THEN** the API answers 200 and the farm's `documents` is `[]`

#### Scenario: A disabled custom key

- **WHEN** CO has the custom field `lote` with `enabled: false`, and a farm of CO is sent with `attributes` `{"lote": "L-1"}`
- **THEN** the API answers 200 and the farm's `attributes` is `{}`
