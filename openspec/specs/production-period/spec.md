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

### Requirement: Every upload source reads the production dates into days

The web SHALL read a farm's production date and production end date, before sending
them to `/farms/parse`, into `yyyy-mm-dd` days, the same way for the Excel template
(cards 1 and 3), a geo file's attributes and a geo file joined to an Excel:

- an Excel date cell SHALL be the calendar day it shows, in any browser time zone;
- a date-time written by a machine SHALL be read by its form; a geo file's
  `yyyy-mm-dd` date field is text and follows the next rule:
  - with a zone (such as `Z` or `+01:00`, as Monbo's exports wrote it before 2026-11)
    it SHALL be the UTC day of the nearest UTC midnight, that is, of the instant plus
    12 hours, the same in any browser time zone;
  - without a zone (`yyyy-mm-ddThh:mm:ss`, as the API's import returns a geo file's
    date field) it SHALL be its date part;
- text SHALL follow the rule of "A production date is a calendar day in one of two
  formats": `yyyy-mm-dd` or `dd/mm/yyyy`, day first in every language.

A missing end-date column or attribute, or an empty end date, SHALL leave the farm
with a single date.

A date that can't be read SHALL be a problem of its row (Excel) or feature (geo
file). The problem names the row or feature, the value as written and the formats
`dd/mm/aaaa` and `aaaa-mm-dd` (`dd/mm/yyyy` and `yyyy-mm-dd` in English). An end date
before the start date SHALL also be a problem of its row or feature. A source with
such a problem SHALL not be uploadable, as with any other row problem.

#### Scenario: Day-first text in Spanish

- **WHEN** the user uploads the Spanish template with the text `05/03/2024` as the production date
- **THEN** the farm's production date is 2024-03-05, in `America/Bogota`, `UTC` and `Asia/Tokyo`

#### Scenario: A range in the template

- **WHEN** a row has the production date `2024-01-01` and the production end date `30/06/2024`
- **THEN** the farm is sent with `productionDate` `2024-01-01` and `productionDateEnd` `2024-06-30`

#### Scenario: A date cell

- **WHEN** the production date is an Excel date cell for 15 January 2025, read in `America/Bogota`, `UTC` or `Asia/Tokyo`
- **THEN** the farm is sent with `productionDate` `2025-01-15`

#### Scenario: An export made in Madrid uploaded in Bogotá

- **WHEN** a file exported in Madrid has the production date `2024-11-24T23:00:00.000Z` (25 November, local midnight) and is uploaded from `America/Bogota`, `UTC` or `Asia/Tokyo`
- **THEN** the farm is sent with `productionDate` `2024-11-25`

#### Scenario: Month-first text

- **WHEN** row 4 has the text `03/25/2024` as its production date
- **THEN** row 4 has the problem "invalid production date `03/25/2024`" with the expected formats, and the file can't be uploaded

#### Scenario: End before start in a geo file

- **WHEN** a GeoJSON feature has `productionDate` `2024-06-30` and `productionDateEnd` `2024-01-01`
- **THEN** that feature has the problem that its end date is before its start date

#### Scenario: An older template

- **WHEN** the user uploads a template without the "Fecha fin producción" column
- **THEN** each farm has a single production date and no problem

### Requirement: The templates show the date format and the end-date column

Under the default configuration, the upload templates (cards 1 and 3, es and en) SHALL have an optional column
"Fecha fin producción" / "Production end date" right after "Fecha producción" /
"Production date". Their example row SHALL show the date format and an example:
`dd/mm/aaaa` and `25/11/2024` in Spanish, `dd/mm/yyyy` and `25/11/2024` in English.
The end column's example SHALL say it is only filled in for a range. Every cell of
the end column SHALL have the same style as the production date cell of its row
(text format, font, fill and borders), so the column looks like its neighbours.

#### Scenario: Downloading the Spanish template

- **WHEN** the user downloads the Spanish template of card 1 for a country without `fields.json`
- **THEN** column C is "Fecha producción" with the example `dd/mm/aaaa` `25/11/2024`, and column D is "Fecha fin producción", not mandatory

#### Scenario: The end column has borders

- **WHEN** the user opens any of the four default templates in Excel
- **THEN** the empty data cells of column D have the same borders as those of column C

