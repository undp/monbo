## ADDED Requirements

### Requirement: Every upload source reads the production dates into days

The web SHALL read a farm's production date and production end date, before sending
them to `/farms/parse`, into `yyyy-mm-dd` days, the same way for the Excel template
(cards 1 and 3), a geo file's attributes and a geo file joined to an Excel:

- an Excel date cell SHALL be the calendar day it shows, in any browser time zone;
- a date-time written by a machine (`yyyy-mm-ddThh:mm:ss`, as the API's import
  returns a geo file's date field, or with a zone such as `Z`, as Monbo's exports
  wrote it before 2026-11) SHALL be its calendar day in the browser's time zone; a
  geo file's `yyyy-mm-dd` date field is text and follows the next rule;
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

#### Scenario: Month-first text

- **WHEN** row 4 has the text `03/25/2024` as its production date
- **THEN** row 4 has the problem "invalid production date `03/25/2024`" with the expected formats, and the file can't be uploaded

#### Scenario: End before start in a geo file

- **WHEN** a GeoJSON feature has `productionDate` `2024-06-30` and `productionDateEnd` `2024-01-01`
- **THEN** that feature has the problem that its end date is before its start date

#### Scenario: An older template

- **WHEN** the user uploads a template without the "Fecha producción fin" column
- **THEN** each farm has a single production date and no problem

### Requirement: The templates show the date format and the end-date column

The four upload templates (cards 1 and 3, es and en) SHALL have an optional column
"Fecha producción fin" / "Production end date" right after "Fecha producción" /
"Production date". Their example row SHALL show the date format and an example:
`dd/mm/aaaa` and `25/11/2024` in Spanish, `dd/mm/yyyy` and `25/11/2024` in English.
The end column's example SHALL say it is only filled in for a range.

#### Scenario: Downloading the Spanish template

- **WHEN** the user downloads the Spanish template of card 1
- **THEN** column C is "Fecha producción" with the example `dd/mm/aaaa` `25/11/2024`, and column D is "Fecha producción fin", not mandatory
