## ADDED Requirements

### Requirement: Uploads are validated against the chosen report

`POST /farms/parse` SHALL take an optional query parameter `report`, a report id matching `^[a-z][a-z0-9_]{0,49}$`, defaulting to `eudr`. A malformed id SHALL answer 422. Each farm SHALL be validated, and its values kept or dropped, against the effective fields that report has in the farm's country, read once per country per request. When the farm's country has no published, valid report with that id (unknown, unpublished, deleted, rejected, or every report other than EUDR while the country's `fields.json` is broken), the route SHALL answer 400 with the coded refusal `unknown_report`, and nothing about the other farms SHALL be returned. A farm whose report has a field disabled SHALL have that field's values dropped exactly as a disabled field's are today. A custom key that is in the country's catalogue but out of the chosen report SHALL be dropped, not refused. The route SHALL NOT store the report id anywhere.

#### Scenario: Without a report

- **WHEN** a client posts farms of CO without `report`
- **THEN** they are validated against CO's EUDR report, exactly as before report types

#### Scenario: A report without production data

- **WHEN** CO's published `organico` doesn't list `productionDate`, `production` or `cropType`, and a farm of CO without any of them is sent with `report=organico`
- **THEN** the response is 200 and the farm has `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` null

#### Scenario: The same farm under EUDR

- **WHEN** the same farm is sent without `report`
- **THEN** the API answers 400 with `field_required` on `productionDate`

#### Scenario: A field out of the chosen report is dropped

- **WHEN** CO's `lote` is enabled in EUDR and out of `organico`, and a farm with `attributes: {"lote": "L-1"}` is sent with `report=organico`
- **THEN** the response is 200 and the farm's `attributes` is `{}`

#### Scenario: Malformed report id

- **WHEN** a client posts farms with `report=Organico!`
- **THEN** the API answers 422

### Requirement: Other capabilities read the chosen report's fields

Wherever another capability speaks of a country's upload fields (its `fields.json`, `GET /fields`, "the selected country's fields" or "the country's fields"), for `POST /farms/parse` and for every part of the web that reads them, that SHALL mean the effective fields of the chosen report in that country: the report sent as `report`, or EUDR without one. A scenario of another capability that disables, makes optional or leaves out of the report `productionDate`, `production` or `cropType` SHALL be read as happening in a report other than EUDR, since EUDR keeps them enabled, required and in the report.

#### Scenario: A disabled production date in another capability

- **WHEN** a scenario of `upload-fields` says "CO's `productionDate` is disabled" and a farm of CO is sent with `productionDate` `soon`
- **THEN** it holds for a CO report that leaves `productionDate` out, sent as `report`; sent without `report`, the farm is refused with `invalid_production_date`, because EUDR's `productionDate` is enabled
