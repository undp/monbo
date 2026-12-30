## MODIFIED Requirements


### Requirement: Field kinds

A country's upload fields SHALL be an ordered list in which every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `coordinates` (the coordinates format, geometry type and coordinates columns), `area` and `documents` (three document name/link pairs). Core fields SHALL always be enabled and always in the report, SHALL keep their default labels, and SHALL have fixed required flags: required for `producer` and `coordinates`, not required for `id`, `area` and `documents`.
- **builtin**: `productionDate`, `productionDateEnd`, `production` (quantity and unit), `cropType`, `region` and `association`. Each SHALL have `enabled`, `required` and `in_report`. Only `region` and `association` SHALL have a label of their own; the other builtin fields SHALL keep their default labels. In the EUDR report (`fields.json`), `productionDate`, `production` and `cropType` are the EUDR minimum: they SHALL always be enabled, required and in the report, whatever their stored flags, which SHALL be ignored without making the file invalid. In every other report each builtin field SHALL take that report's flags (see `report-types`, "Effective fields of a report").
- **custom**: a field created by a country's admin, identified by its `key`.

The order of the list SHALL be the order of the template's columns and of the Excel export's columns. In the report and the GeoJSON export, the farm's own data, `region` and `association` keep a fixed place, and the custom fields follow the list's order; the farm details show the configurable fields in the list's order. No field SHALL carry a visible-in-tables flag.

#### Scenario: Kinds in a response

- **WHEN** `GET /fields?country=CO` answers
- **THEN** every field carries `kind` `core`, `builtin` or `custom`, the five core fields and six builtin fields are each present exactly once, and no field has a `visibleInTable` property

#### Scenario: The production fields are builtin

- **WHEN** `GET /fields?country=CO` answers
- **THEN** `productionDate`, `productionDateEnd`, `production` and `cropType` have `kind: "builtin"`, and `documents` has `kind: "core"`, `enabled: true`, `required: false` and `inReport: true`

#### Scenario: Stored flags can't relax the EUDR minimum

- **WHEN** CO's `fields.json` has `{"id": "cropType", "enabled": false}` and `{"id": "production", "required": false, "in_report": false}`
- **THEN** `GET /fields?country=CO` returns `cropType` and `production` enabled, required and in the report, the file is not reported as invalid, and its stored entries are unchanged

#### Scenario: Another report relaxes them

- **WHEN** CO's `organico` lists `{"id": "cropType", "enabled": true, "required": false}` and doesn't list `production`
- **THEN** `organico`'s `cropType` is enabled and optional, and its `production` is disabled

### Requirement: The parse route validates each farm against its country's fields

`POST /farms/parse` SHALL validate each farm against the effective fields of the chosen report (`report-types`, "Uploads are validated against the chosen report") in the farm's `country`, as `GET /reports` returns them. Without `report`, that is the EUDR report, as `GET /fields` returns it: the default configuration in the flat layout, for an unregistered or disabled country, and for a missing or invalid `fields.json`. It SHALL answer 400, with a message that names the farm's ID and the field (its key and its label in the request's locale), when:

- a builtin field whose effective `required` is true is empty: `productionDate`, `productionDateEnd`, `cropType`, `region` or `association` null, missing or blank, or `production` with its quantity or its unit null, missing or blank;
- an enabled `production` has a quantity and no unit (the field named is `production`);
- an enabled `productionDateEnd` has a value and `productionDate` is empty (the field named is `productionDate`);
- a custom field whose effective `required` is true is empty;
- `attributes` has more than 10 entries, or a key that is neither one of the country's custom fields (in its catalogue, whether or not the chosen report has it) nor the key of one it deleted;
- a custom value doesn't match its field's type:
  - `number`: a JSON number, or a string the request's locale reads as a number (as the production quantity is read, see "Text numbers follow the request's locale"); it SHALL be finite;
  - `date`: a string in the production-date formats (`yyyy-mm-dd` or `dd/mm/yyyy`) naming a day that exists;
  - `link`: a string that is an `http` or `https` URL with a host;
  - `text`: a string;
- a custom string value is longer than its cap: 500 characters for `text` once trimmed, and 2048 characters for any other value as sent.

These checks use the code `field_required` (see "Coded refusals of the parse route"). An enabled `production` with a unit and no quantity SHALL be read as no production: its `production` and `productionQuantityUnit` SHALL come back null, without a refusal. An enabled `cropType` left empty and not required SHALL come back null. The value of a deleted key SHALL be dropped from the farm, as a disabled field's, so a page loaded before the deletion still uploads. The production date, end date and quantity that are present SHALL be validated as before (see the `production-period` capability and "Text numbers follow the request's locale"). Invalid user input SHALL never make the route answer 500.

#### Scenario: A builtin made required

- **WHEN** CO's `fields.json` has `region` with `required: true`, and a farm `F01` of CO is sent without `region`
- **THEN** the API answers 400 and the message names `F01` and `region`

#### Scenario: A country without fields.json

- **WHEN** the same farm is sent with country EC, registered without a `fields.json`
- **THEN** the API answers 200, as before per-country fields

#### Scenario: A required production date left blank

- **WHEN** a farm `F07` of EC, which has no `fields.json`, is sent with `productionDate` `""`
- **THEN** the API answers 400 with the code `field_required` and params `{"farmId": "F07", "key": "productionDate", "field": "Fecha producción"}` for `locale=es`

#### Scenario: Optional production data left out

- **WHEN** CO's published `organico` has `productionDate`, `production` and `cropType` enabled with `required: false`, and a farm of CO is sent with `report=organico` and without `productionDate`, `productionQuantity`, `productionQuantityUnit` and `cropType`
- **THEN** the API answers 200 and the farm's `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` are null

#### Scenario: A quantity without its unit

- **WHEN** CO's `organico` has `production` enabled and not required, and a farm `F08` of CO is sent with `report=organico`, `productionQuantity` `12` and no `productionQuantityUnit`
- **THEN** the API answers 400 with the code `field_required` naming `F08` and `production`

#### Scenario: A unit without a quantity

- **WHEN** CO's `organico` has `production` enabled and not required, and a farm of CO is sent with `report=organico`, `productionQuantityUnit` `kg` and no `productionQuantity`
- **THEN** the API answers 200 and the farm's `production` and `productionQuantityUnit` are null

#### Scenario: An end date without a start date

- **WHEN** CO's `organico` has `productionDate` enabled and not required, and a farm `F09` of CO is sent with `report=organico`, `productionDateEnd` `2024-06-30` and no `productionDate`
- **THEN** the API answers 400 with the code `field_required` naming `F09` and `productionDate`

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

- **WHEN** CO has the number field `peso`, and a farm `F04` of CO is sent with `locale=en` and `attributes` `{"peso": "1,5"}`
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

### Requirement: Coded refusals of the parse route

Every 400 of `POST /farms/parse` SHALL have `detail` an object `{ "code", "message", "params" }`: `code` names the rule, `message` is an English sentence that names the farm when the refusal is about one, and `params` carries the farm's ID as `farmId` (when the refusal is about one farm) and what the user needs to fix it. Echoed values SHALL be cut to 40 characters. The route SHALL declare this 400 in the OpenAPI. The codes and their params SHALL be:

- `invalid_locale`: `locale`.
- `duplicate_ids`: `ids` (the repeated IDs, joined with ", ").
- `too_many_farms_without_id`: `max` (10000).
- `invalid_production_date`, `invalid_production_date_end`: `farmId`, `value`.
- `production_end_before_start`: `farmId`, `start`, `end` (as `yyyy-mm-dd`).
- `invalid_production_quantity`, `invalid_area`, `invalid_country`: `farmId`, `value`.
- `production_quantity_out_of_range`, `area_out_of_range`: `farmId`, `value` (a negative or non-finite production quantity or area, see "Out-of-range area and production quantity are refused").
- `open_ring`: `farmId`.
- `coordinates_out_of_range`: `farmId`, `lng`, `lat`.
- `geometry_type_mismatch`: `farmId`, `declared` (the farm's `geometryType`), `actual` (the coordinates' type).
- `invalid_coordinates`: `farmId` (coordinates that can't be read for any other reason).
- `invalid_document_url`: `farmId`, `url`.
- `field_required`, `field_invalid_number`, `field_invalid_date`, `field_invalid_link`, `field_invalid_text`: `farmId`, `key`, `field` (the field's label in the request's locale).
- `field_too_long`: `farmId`, `key`, `field`, `max`.
- `too_many_attributes`: `farmId`, `count`, `max`.
- `unknown_attribute`: `farmId`, `key`.
- `polygon_generation_error`: `farmId`.
- `unknown_report`: `farmId`, `report` (the requested report id), `country` (the farm's country): the country has no published, valid report with that id.

The route SHALL refuse at the first problem, in the same order as before. Besides what it refused before, it SHALL refuse a negative or non-finite area or production quantity with the codes above, and a text number whose first group of thousands starts with `0` as a number in the wrong format (`invalid_area`, `invalid_production_quantity` or `field_invalid_number`), see "Text numbers follow the request's locale". A request whose JSON doesn't match the request model SHALL keep FastAPI's 422.

#### Scenario: The reported open ring

- **WHEN** a farm `OPEN-RING-01` is sent with the GeoJSON coordinates `[[[-74.0801, 4.6101], [-74.0795, 4.6096], [-74.0798, 4.6091], [-74.0806, 4.6094]]]`
- **THEN** the API answers 400 with `detail.code` `open_ring`, `detail.params.farmId` `OPEN-RING-01`, and a `detail.message` that names `OPEN-RING-01`

#### Scenario: A number that isn't one

- **WHEN** a farm `F02` is sent with `locale=es` and `area` `"3.50"`
- **THEN** the API answers 400 with the code `invalid_area` and params `{"farmId": "F02", "value": "3.50"}`

#### Scenario: A required custom field

- **WHEN** CO requires the custom field `lote` labelled "Lote", and a farm `F03` of CO is sent with `locale=es` and no `lote`
- **THEN** the API answers 400 with the code `field_required` and params `{"farmId": "F03", "key": "lote", "field": "Lote"}`

#### Scenario: Repeated IDs

- **WHEN** two farms are sent with the ID `F04`
- **THEN** the API answers 400 with the code `duplicate_ids` and `params.ids` `F04`

#### Scenario: Coordinates out of range

- **WHEN** a farm `F05` is sent with the WKT `POINT (200 10)`
- **THEN** the API answers 400 with the code `coordinates_out_of_range`, `params.farmId` `F05` and `params.lng` 200

#### Scenario: A negative area

- **WHEN** a farm `F06` is sent with `area` `"-3"`
- **THEN** the API answers 400 with the code `area_out_of_range` and params `{"farmId": "F06", "value": "-3"}`

#### Scenario: A report the country doesn't publish

- **WHEN** a farm `F01` of CO is sent with `report=organico` and CO's `organico` is unpublished
- **THEN** the API answers 400 with `detail.code` `unknown_report` and `detail.params` `{"farmId": "F01", "report": "organico", "country": "CO"}`
