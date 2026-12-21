## MODIFIED Requirements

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
