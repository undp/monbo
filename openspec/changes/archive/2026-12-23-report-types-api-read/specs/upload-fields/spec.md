## MODIFIED Requirements

### Requirement: Public fields route

`GET /fields?country=CC` SHALL return a country's full effective field list in order, core, builtin and custom alike, disabled ones included. That list SHALL be the fields of the country's EUDR report (see `report-types`, "Built-in EUDR report"), the same list `GET /reports` returns for that report. The route SHALL be kept so that a tab opened before report types keeps working. Each field SHALL carry:

- `id` and `kind`;
- `label`, with `es` and `en`: the stored label, or the default one when none is stored or the field is core;
- `enabled`, `required` and `inReport`.

A custom field SHALL also carry `type` and `example` (`null` when it has none). The response SHALL be a list discriminated by `kind`, and every field the response always sends SHALL be required in the OpenAPI schema. A malformed country code SHALL answer 422. The route SHALL NOT answer 500 because of a country's fields file.

#### Scenario: Malformed country

- **WHEN** `GET /fields?country=co` is called
- **THEN** the API answers 422

#### Scenario: Contract

- **WHEN** the OpenAPI document is generated
- **THEN** `/fields` declares a response of a list of `CoreUploadField | BuiltinUploadField | CustomUploadField` discriminated by `kind`, with every property required

#### Scenario: The EUDR report's fields

- **WHEN** CO has a `reports.json` with the report `organico` and a client calls `GET /fields?country=CO`
- **THEN** the response equals the `fields` of the report with id `eudr` in `GET /reports?country=CO`, and none of `organico`'s flags
