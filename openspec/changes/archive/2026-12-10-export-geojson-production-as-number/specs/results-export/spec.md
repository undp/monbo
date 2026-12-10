## MODIFIED Requirements

### Requirement: The GeoJSON export carries the configurable fields in the report

Every GeoJSON export (the downloads of "Polygon validation", "Deforestation analysis" and the report, and the report's per-farm GeoJSON link) SHALL write the farm's configurable fields by the selected country's fields:

- `region` and `association` SHALL be written, as today, only when that field is enabled and in the report; a field left out of the report, or disabled, SHALL NOT be a property.
- Each enabled custom field in the report SHALL be a property named after its `key`, with the farm's value (a number as a number, a date as its `YYYY-MM-DD` text), or `""` when the farm has none. A custom field that is disabled or out of the report SHALL NOT be a property.
- The documents SHALL NOT be written, as today.
- `production` SHALL be the farm's quantity as a JSON number, never as text, so a quantity such as 12.345 uploads again instead of reading as an ambiguous text number (farm-upload, "Ambiguous text numbers are rejected").
- The TRACES properties (`ProducerName`, `ProducerCountry`, `ProductionPlace`, `Area`) and the core properties (`id`, `productionDate`, `productionDateEnd`, `production`, `productionQuantityUnit`, `cropType`) SHALL NOT change, whatever the configuration.
- The properties that only an export has (the validation `status`, the layer results) SHALL come after the farm's fields and win over a custom field of the same name.

When the country's fields could not be loaded, the export SHALL write `region` and `association` as today and no custom field. With the default configuration, every feature SHALL be identical to the one written without the country's fields. The property names SHALL be the ones the geo file import reads, so a GeoJSON export can be uploaded again by method 2 with the fields it carries.

#### Scenario: A custom field in the report

- **WHEN** the country has an enabled custom field `cert_rfa` in the report and a farm with `cert_rfa` "RA-123" is exported to GeoJSON
- **THEN** its feature has `"cert_rfa": "RA-123"`, and its TRACES properties are unchanged

#### Scenario: A custom field outside the report

- **WHEN** the country's custom field `lote` is enabled but not in the report, and a farm with a `lote` value is exported to GeoJSON
- **THEN** its feature has no `lote` property, and it still has `ProducerName`, `ProducerCountry`, `ProductionPlace` and `Area`

#### Scenario: A builtin field outside the report

- **WHEN** the country keeps the association enabled but out of the report
- **THEN** no feature has an `association` property

#### Scenario: The default configuration

- **WHEN** the selected country has the default fields and the farms are exported to GeoJSON
- **THEN** each feature equals the one written without the country's fields

#### Scenario: The report's per-farm link

- **WHEN** the report of a country with `cert_rfa` in the report is generated
- **THEN** the GeoJSON of a farm's link carries `cert_rfa` like the downloads


#### Scenario: A quantity with three decimals uploads again

- **WHEN** a farm with a production of 12.345 kg is exported to GeoJSON and the file is uploaded by method 2, in Spanish or English
- **THEN** its feature has `"production": 12.345` as a number, and the farm comes back with a quantity of 12.345 and no ambiguous-number error
