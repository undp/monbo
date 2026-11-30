# production-period Specification

## Purpose
TBD - created by archiving change validate-production-period-api. Update Purpose after archive.
## Requirements
### Requirement: A production date is a calendar day in one of two formats

A farm's production date, and its optional production end date, SHALL each be a calendar day
that exists, written `yyyy-mm-dd` (for example `2024-03-05`) or `dd/mm/yyyy` (for example
`05/03/2024`). The day and the month of `dd/mm/yyyy` MAY have one digit (`5/3/2024`). A
`dd/mm/yyyy` date SHALL always be read day first, whatever the language of the interface or
of the request, so `05/03/2024` is 5 March 2024. Surrounding spaces SHALL be ignored. Any
other text SHALL be rejected, never guessed.

#### Scenario: Day first

- **WHEN** a farm's production date is `05/03/2024`
- **THEN** its production period starts and ends on 2024-03-05

#### Scenario: ISO day

- **WHEN** a farm's production date is `2024-03-05`
- **THEN** its production period starts and ends on 2024-03-05

#### Scenario: A day that doesn't exist

- **WHEN** a farm's production date is `31/02/2024` or `2024-13-01`
- **THEN** it is rejected as an invalid production date

#### Scenario: Month first is not guessed

- **WHEN** a farm's production date is `03/25/2024`
- **THEN** it is rejected as an invalid production date, since month 25 doesn't exist

### Requirement: The API validates the production period

`POST /farms/parse` SHALL read each farm's `productionDate` (mandatory) and
`productionDateEnd` (optional; null, missing or blank means a single date) with the formats of
the previous requirement. It SHALL answer 400, naming the farm's ID and the expected formats,
when either date is invalid or when the end date is before the start date. It SHALL never
answer 500 for a production date.

Each `FarmData` it returns SHALL carry `productionPeriod`, with `start` and `end` as
`yyyy-mm-dd` days. A single date SHALL have `end` equal to `start`. An end date equal to the
start date SHALL be a single date.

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

