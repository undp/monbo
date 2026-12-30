## MODIFIED Requirements

### Requirement: Exports write the production date as a day

The GeoJSON and Excel exports SHALL write each farm's production period as `yyyy-MM-dd` days, whatever the browser's time zone. The start SHALL be written as the production date (the Excel's "Fecha producción"/"Production date" column, the GeoJSON's `productionDate`). A range SHALL also write its end (the Excel's "Fecha fin producción"/"Production end date" column, the GeoJSON's `productionDateEnd`). A single date SHALL leave the Excel end column empty and SHALL NOT write `productionDateEnd` in the GeoJSON. A farm without a production period SHALL leave both Excel date columns empty and SHALL write neither `productionDate` nor `productionDateEnd` in the GeoJSON; likewise a null crop type, production quantity or unit SHALL be an empty Excel cell and no GeoJSON property, never `0`, `"null"` or `""`.

#### Scenario: Date from an Excel cell

- **WHEN** a farm whose production period came from an Excel date cell for 15 January 2025 is exported, in Bogotá, UTC or Tokyo
- **THEN** both exports write `2025-01-15` as the production date, the Excel's end column is empty, and the GeoJSON has no `productionDateEnd`

#### Scenario: Date typed in another format

- **WHEN** a farm's production date was uploaded as the day-first text `15/01/2025` in the Spanish template and is exported
- **THEN** both exports write `2025-01-15`, the day `/farms/parse` returned

#### Scenario: A farm without production data

- **WHEN** a farm whose `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` are null is exported, and the country has those fields enabled and in the report
- **THEN** the Excel's date, quantity, unit and crop cells of its row are empty, and its GeoJSON feature has no `productionDate`, `productionDateEnd`, `production`, `productionQuantityUnit` or `cropType`

#### Scenario: A range

- **WHEN** a farm whose production period is 2024-01-01 to 2024-06-30 is exported
- **THEN** both exports write `2024-01-01` as the production date and `2024-06-30` as the end date

### Requirement: The GeoJSON export carries the configurable fields in the report

Every GeoJSON export (the downloads of "Polygon validation", "Deforestation analysis" and the report, and the report's per-farm GeoJSON link) SHALL write the farm's configurable fields by the selected country's fields:

- `region` and `association` SHALL be written, as today, only when that field is enabled and in the report; a field left out of the report, or disabled, SHALL NOT be a property.
- Each enabled custom field in the report SHALL be a property named after its `key`, with the farm's value (a number as a number, a date as its `YYYY-MM-DD` text), or `""` when the farm has none. A custom field that is disabled or out of the report SHALL NOT be a property.
- The documents SHALL NOT be written, as today.
- `productionDate` and `productionDateEnd` (see "Exports write the production date as a day"), `production` with `productionQuantityUnit`, and `cropType` SHALL be written only when their field is enabled and in the report, and the farm has the value; `productionDateEnd` also needs `productionDate` in the report.
- `production` SHALL be the farm's quantity as a JSON number, never as text, so a quantity such as 12.345 uploads again instead of reading as an ambiguous text number (farm-upload, "Ambiguous text numbers are rejected").
- The TRACES properties (`ProducerName`, `ProducerCountry`, `ProductionPlace`, `Area`) and `id` SHALL NOT change, whatever the configuration.
- The properties that only an export has (the validation `status`, the layer results) SHALL come after the farm's fields and win over a custom field of the same name.

When the country's fields could not be loaded, the export SHALL write `region`, `association` and the production properties as today, a null value left out, and no custom field. With the default configuration, every feature SHALL be identical to the one written without the country's fields. The property names SHALL be the ones the geo file import reads, so a GeoJSON export can be uploaded again by method 2 with the fields it carries.

#### Scenario: A custom field in the report

- **WHEN** the country has an enabled custom field `cert_rfa` in the report and a farm with `cert_rfa` "RA-123" is exported to GeoJSON
- **THEN** its feature has `"cert_rfa": "RA-123"`, and its TRACES properties are unchanged

#### Scenario: A custom field outside the report

- **WHEN** the country's custom field `lote` is enabled but not in the report, and a farm with a `lote` value is exported to GeoJSON
- **THEN** its feature has no `lote` property, and it still has `ProducerName`, `ProducerCountry`, `ProductionPlace` and `Area`

#### Scenario: A builtin field outside the report

- **WHEN** the country keeps the association enabled but out of the report
- **THEN** no feature has an `association` property

#### Scenario: Production data outside the report

- **WHEN** the country keeps `production` and `cropType` enabled but out of the report
- **THEN** no feature has `production`, `productionQuantityUnit` or `cropType`, and every feature still has `ProducerName`, `ProducerCountry`, `ProductionPlace` and its `productionDate`

#### Scenario: The default configuration

- **WHEN** the selected country has the default fields and the farms are exported to GeoJSON
- **THEN** each feature equals the one written without the country's fields

#### Scenario: The report's per-farm link

- **WHEN** the report of a country with `cert_rfa` in the report is generated
- **THEN** the GeoJSON of a farm's link carries `cert_rfa` like the downloads

#### Scenario: A quantity with three decimals uploads again

- **WHEN** a farm with a production of 12.345 kg is exported to GeoJSON and the file is uploaded by method 2, in Spanish or English
- **THEN** its feature has `"production": 12.345` as a number, and the farm comes back with a quantity of 12.345 and no ambiguous-number error
