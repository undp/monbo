## MODIFIED Requirements

### Requirement: The API validates the production period

`POST /farms/parse` SHALL read each farm's `productionDate` and `productionDateEnd` (null, missing or blank means a single date) with the formats of the previous requirement, when the farm's country has them enabled (see the `upload-fields` capability: both are builtin fields; `productionDate` is required by default, and a required one left empty is refused with `field_required`). It SHALL answer 400, naming the farm's ID and the expected formats, when either date that is read is invalid or when the end date is before the start date. It SHALL never answer 500 for a production date.

Each `FarmData` it returns SHALL carry `productionPeriod`, with `start` and `end` as `yyyy-mm-dd` days, or `null` when the farm has no production date or its country's `productionDate` field is disabled. A single date SHALL have `end` equal to `start`. An end date equal to the start date SHALL be a single date. `productionPeriod` SHALL stay a required property of `FarmData` in the OpenAPI, as a nullable one.

#### Scenario: A range

- **WHEN** a farm is sent with `productionDate` `2024-01-01` and `productionDateEnd` `30/06/2024`
- **THEN** its `productionPeriod` is `{"start": "2024-01-01", "end": "2024-06-30"}`

#### Scenario: A single date

- **WHEN** a farm is sent with `productionDate` `25/11/2024` and no `productionDateEnd`
- **THEN** its `productionPeriod` is `{"start": "2024-11-25", "end": "2024-11-25"}`

#### Scenario: End before start

- **WHEN** a farm `F01` is sent with `productionDate` `2024-06-30` and `productionDateEnd` `2024-01-01`
- **THEN** the API answers 400 and the message names `F01`

#### Scenario: Invalid text

- **WHEN** a farm `F02` is sent with `productionDate` `March 2024`
- **THEN** the API answers 400, and the message names `F02` and the formats `yyyy-mm-dd` and `dd/mm/yyyy`

#### Scenario: No production date in an optional field

- **WHEN** CO's `productionDate` is enabled and not required, and a farm of CO is sent without `productionDate` and `productionDateEnd`
- **THEN** the API answers 200 and its `productionPeriod` is `null`

#### Scenario: The contract

- **WHEN** the OpenAPI document is generated
- **THEN** `FarmData.productionPeriod` is required and nullable, and `InputFarmData.productionDate` is optional
