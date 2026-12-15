## MODIFIED Requirements

### Requirement: The farm sheet shows the production date that was uploaded

The farm sheet SHALL show the farm's production period (`productionPeriod` from `/farms/parse`) as the calendar days the user uploaded, whatever the browser's time zone. Each day is a `yyyy-mm-dd` value and SHALL be read as that day, never as UTC midnight. A day SHALL be printed `dd-MM-yyyy` in Spanish and `yyyy-MM-dd` in English. A single date (`start` equal to `end`) SHALL be printed as one day. A range SHALL be printed as "<start> a <end>" in Spanish and "<start> to <end>" in English, under the same label.

#### Scenario: A text date west of UTC

- **WHEN** a farm's production period is 2025-01-15 to 2025-01-15 and the browser's time zone is `America/Bogota`
- **THEN** its sheet reads `15-01-2025` in Spanish and `2025-01-15` in English

#### Scenario: A range

- **WHEN** a farm's production period is 2024-01-01 to 2024-06-30
- **THEN** its sheet reads `01-01-2024 a 30-06-2024` in Spanish and `2024-01-01 to 2024-06-30` in English

#### Scenario: Day-first text uploaded in Spanish

- **WHEN** the production date `05/03/2024` was uploaded in the Spanish template
- **THEN** the farm sheet reads `05-03-2024`

#### Scenario: The three inputs agree

- **WHEN** the same day, January 15 2025, arrives as an Excel text cell, as an Excel date cell and from the manual farm form, in `America/Bogota`, `UTC` or `Asia/Tokyo`
- **THEN** the three farms have the production period 2025-01-15 to 2025-01-15 and show `15-01-2025` in Spanish

#### Scenario: A date that cannot be read

- **WHEN** a farm's production date is the text `31/02/2025`, which is not a day
- **THEN** `/farms/parse` rejects the farm with a validation error, so no farm sheet is built with an unreadable date
