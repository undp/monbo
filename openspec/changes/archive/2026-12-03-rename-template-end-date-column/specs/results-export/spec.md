## MODIFIED Requirements

### Requirement: Exports write the production date as a day

The GeoJSON and Excel exports SHALL write each farm's production period as `yyyy-MM-dd` days, whatever the browser's time zone. The start SHALL be written as the production date (the Excel's "Fecha producción"/"Production date" column, the GeoJSON's `productionDate`). A range SHALL also write its end (the Excel's "Fecha fin producción"/"Production end date" column, the GeoJSON's `productionDateEnd`). A single date SHALL leave the Excel end column empty and SHALL NOT write `productionDateEnd` in the GeoJSON.

#### Scenario: Date from an Excel cell

- **WHEN** a farm whose production period came from an Excel date cell for 15 January 2025 is exported, in Bogotá, UTC or Tokyo
- **THEN** both exports write `2025-01-15` as the production date, the Excel's end column is empty, and the GeoJSON has no `productionDateEnd`

#### Scenario: Date typed in another format

- **WHEN** a farm's production date was uploaded as the day-first text `15/01/2025` in the Spanish template and is exported
- **THEN** both exports write `2025-01-15`, the day `/farms/parse` returned

#### Scenario: A range

- **WHEN** a farm whose production period is 2024-01-01 to 2024-06-30 is exported
- **THEN** both exports write `2024-01-01` as the production date and `2024-06-30` as the end date
