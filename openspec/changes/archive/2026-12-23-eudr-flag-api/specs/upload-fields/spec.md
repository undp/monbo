## ADDED Requirements

### Requirement: Each field says whether the EUDR needs it

Every upload field SHALL carry an effective boolean `eudr`, "needed for the EUDR due diligence", in `GET /fields`, `GET /admin/fields` and every admin route that returns a field. It SHALL be required in the OpenAPI.

- A core field's `eudr` SHALL be fixed in code: `true` for `producer` and `coordinates`, `false` for `id`, `area` and `documents`. An `eudr` key stored on a core entry SHALL be ignored.
- A builtin or custom entry of `fields.json` MAY set `eudr` to a JSON boolean. A missing key SHALL take the field's default: `true` for `productionDate`, `production` and `cropType`; `false` for `productionDateEnd`, `region`, `association` and every custom field. Any other value SHALL make the file invalid, like a non-boolean `required`.
- The effective `eudr` SHALL be `false` whenever the field is disabled, and for `productionDateEnd` whenever `productionDate` is disabled, whatever is stored.
- `eudr` SHALL NOT make a field required: `POST /farms/parse` SHALL validate and refuse exactly as without it.

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` calls `GET /fields`
- **THEN** `producer`, `coordinates`, `productionDate`, `production` and `cropType` have `eudr: true` and every other field has `eudr: false`

#### Scenario: A bare stored entry keeps its default

- **WHEN** CO's `fields.json` holds `{"id": "cropType"}` and `{"id": "region"}`
- **THEN** `GET /fields?country=CO` returns `cropType` with `eudr: true` and `region` with `eudr: false`

#### Scenario: A stored flag

- **WHEN** CO's `fields.json` holds `{"id": "region", "eudr": true}` and a custom field `lote` with `"eudr": true`
- **THEN** both have `eudr: true` in `GET /fields?country=CO`

#### Scenario: A disabled field is not marked

- **WHEN** CO's `fields.json` holds `{"id": "cropType", "enabled": false}`
- **THEN** `cropType` has `eudr: false`

#### Scenario: The end date follows the start date

- **WHEN** CO's `fields.json` holds `{"id": "productionDate", "enabled": false}` and `{"id": "productionDateEnd", "eudr": true}`
- **THEN** `productionDateEnd` has `eudr: false`

#### Scenario: A core entry can't change its flag

- **WHEN** CO's `fields.json` holds `{"id": "producer", "eudr": false}` and `{"id": "area", "eudr": true}`
- **THEN** the file is valid, `producer` has `eudr: true` and `area` has `eudr: false`

#### Scenario: A non-boolean flag

- **WHEN** CO's `fields.json` holds `{"id": "region", "eudr": "true"}`
- **THEN** CO gets the default configuration and the file's problem names the entry

#### Scenario: The flag doesn't require the data

- **WHEN** CO marks the optional `region` with `eudr: true` and a farm of CO is sent to `POST /farms/parse` without a region
- **THEN** the farm is accepted with `region: null`

### Requirement: The admin edits a field's EUDR flag

`PUT /admin/fields/{key}` SHALL accept `eudr` (boolean) in its partial update of a builtin or custom field: an omitted `eudr` keeps the stored value, `eudr: null` SHALL answer 422, and the stored entry SHALL receive the `eudr` key only. A core field SHALL keep answering 400. `POST /admin/fields` SHALL create a custom field with `eudr: false` and SHALL NOT take `eudr` in its body.

#### Scenario: Marking a field

- **WHEN** CO's admin sends `PUT /admin/fields/region` with `{"eudr": true}`
- **THEN** the response has `eudr: true`, CO's stored `region` entry gains `"eudr": true` and keeps its other keys

#### Scenario: Unmarking a default

- **WHEN** CO's admin sends `PUT /admin/fields/cropType` with `{"eudr": false}`
- **THEN** `GET /fields?country=CO` returns `cropType` with `eudr: false`

#### Scenario: A null flag

- **WHEN** CO's admin sends `PUT /admin/fields/region` with `{"eudr": null}`
- **THEN** the API answers 422 and writes nothing

#### Scenario: A core field

- **WHEN** CO's admin sends `PUT /admin/fields/producer` with `{"eudr": false}`
- **THEN** the API answers 400 and writes nothing

#### Scenario: A new custom field

- **WHEN** CO's admin creates a custom field
- **THEN** the response has `eudr: false`
