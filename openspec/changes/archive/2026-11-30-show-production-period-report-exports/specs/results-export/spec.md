## MODIFIED Requirements

### Requirement: Excel exports can be uploaded again

An Excel export SHALL be readable as a farms file in the same language: uploading it SHALL give back the same farms, with the same ID, producer, production date or production range, quantity, unit, region, crop, association, documents and geometry. A point's area SHALL come back as it was, not rounded: an upload takes a zero area as missing and gives the point the default 1 ha. Production quantity and area SHALL be written as numeric cells, so they don't depend on the language's decimal separator.

#### Scenario: Spanish export uploaded again

- **WHEN** a polygon farm with a production of 1200.5 kg and a point farm of 2.5 ha are exported in Spanish, and the file is uploaded in Spanish
- **THEN** both farms parse with no errors, with 1200.5 as the quantity, the same polygon, and 2.5 ha for the point

#### Scenario: English export uploaded again

- **WHEN** the same farms are exported and uploaded in English
- **THEN** they parse with no errors and the same values

#### Scenario: A range uploaded again

- **WHEN** a farm with the production period 2024-01-01 to 2024-06-30 is exported to Excel and uploaded again, in either language
- **THEN** it parses with the same period

### Requirement: Exports write the production date as a day

The GeoJSON and Excel exports SHALL write each farm's production period as `yyyy-MM-dd` days, whatever the browser's time zone. The start SHALL be written as the production date (the Excel's "Fecha producción"/"Production date" column, the GeoJSON's `productionDate`). A range SHALL also write its end (the Excel's "Fecha producción fin"/"Production end date" column, the GeoJSON's `productionDateEnd`). A single date SHALL leave the Excel end column empty and SHALL NOT write `productionDateEnd` in the GeoJSON.

#### Scenario: Date from an Excel cell

- **WHEN** a farm whose production period came from an Excel date cell for 15 January 2025 is exported, in Bogotá, UTC or Tokyo
- **THEN** both exports write `2025-01-15` as the production date, the Excel's end column is empty, and the GeoJSON has no `productionDateEnd`

#### Scenario: Date typed in another format

- **WHEN** a farm's production date was uploaded as the day-first text `15/01/2025` in the Spanish template and is exported
- **THEN** both exports write `2025-01-15`, the day `/farms/parse` returned

#### Scenario: A range

- **WHEN** a farm whose production period is 2024-01-01 to 2024-06-30 is exported
- **THEN** both exports write `2024-01-01` as the production date and `2024-06-30` as the end date
