## MODIFIED Requirements

### Requirement: Excel exports follow the upload template

The Excel exports of "Polygon validation" and "Deforestation analysis" SHALL start with the 3 header rows of the selected country's generated upload template with coordinates (the one method 1 downloads), in the user's language: the mandatory marks, the headers and the examples of its columns. Each farm SHALL then be written as one row whose first columns are that template's columns, in the template's order, each value under its header. The template's columns SHALL be those of every enabled field of the country, whether it is in the report or not: a disabled builtin field has no column, and each enabled custom field has one, under its label, holding the farm's value from `attributes` (empty when the farm has none). A number SHALL be written as a numeric cell; a date SHALL be written as its `YYYY-MM-DD` text. The coordinates format SHALL be `GeoJSON`. The geometry type SHALL be `Point` or `Polygon`. The coordinates SHALL be the farm's GeoJSON coordinates array: `[lng, lat]` for a point, and the polygon's rings for a polygon. Columns that only the export has SHALL come after the template's columns, with their own headers. When the country's fields could not be loaded, the exports SHALL write today's fixed template columns, headers, marks and examples, with no custom column. With the default configuration, the exports SHALL be identical to those of the fixed template.

#### Scenario: Values under their headers

- **WHEN** a farm with a region, a polygon and an area is exported from "Polygon validation"
- **THEN** its region is under "Región"/"Region", `GeoJSON` under the coordinates format, `Polygon` under the geometry type, its coordinates under the land coordinates and its area under the area, and its validation result under "Resultado Validación"

#### Scenario: Deforestation export header rows

- **WHEN** the results of "Deforestation analysis" are exported
- **THEN** the sheet starts with the template's 3 header rows, and the first farm is on row 4

#### Scenario: Overlap percentage

- **WHEN** an overlap between two farms is exported in the inconsistencies sheet
- **THEN** its percentage is in the column headed "Porcentaje de Traslape"/"Overlap Percentage", merged across the two farms' rows

#### Scenario: The default configuration

- **WHEN** the selected country has the default fields and the results are exported
- **THEN** the first 3 rows equal the static template's rows 1 to 3 over its 19 columns, and each farm row is the one the fixed template gives

#### Scenario: A custom field outside the report

- **WHEN** the country has an enabled custom field "Certificación RFA" (`cert_rfa`, text) that is not in the report, and a farm with `cert_rfa` "RA-123" is exported
- **THEN** the sheet has a column headed "Certificación RFA" at the field's position in the country's order, with "RA-123" in the farm's row

#### Scenario: A disabled builtin field

- **WHEN** the country disabled the region and the results are exported
- **THEN** the sheet has no region column

#### Scenario: A reordered and relabelled country

- **WHEN** the country moved the crop type before the producer and relabelled the association "Cooperativa"
- **THEN** the crop type's column comes before the producer's, and the association's column is headed "Cooperativa"

#### Scenario: Fields that could not be loaded

- **WHEN** the country's fields could not be loaded and the results are exported
- **THEN** the sheet has today's 19 template columns, headers, marks and examples, and no custom column

### Requirement: Excel exports can be uploaded again

An Excel export SHALL be readable as a farms file in the same language and for the same country: uploading it SHALL give back the same farms, with the same ID, producer, production date or production range, quantity, unit, region, crop, association, documents, geometry and custom field values (`attributes`), and with no missing-column or missing-value error for a required field the farms have. A point's declared area SHALL come back as it was, not rounded: an upload takes a missing or zero area as undeclared and gives the point the default 4 ha. A point whose area was assumed (`areaEstimated` true) SHALL be written with an empty area, so it comes back as undeclared, with the 4 ha default and `areaEstimated` true again. Production quantity, area and the values of number custom fields SHALL be written as numeric cells, so they don't depend on the language's decimal separator.

#### Scenario: Spanish export uploaded again

- **WHEN** a polygon farm with a production of 1200.5 kg and a point farm of 2.5 ha are exported in Spanish, and the file is uploaded in Spanish
- **THEN** both farms parse with no errors, with 1200.5 as the quantity, the same polygon, and 2.5 ha for the point

#### Scenario: English export uploaded again

- **WHEN** the same farms are exported and uploaded in English
- **THEN** they parse with no errors and the same values

#### Scenario: A range uploaded again

- **WHEN** a farm with the production period 2024-01-01 to 2024-06-30 is exported to Excel and uploaded again, in either language
- **THEN** it parses with the same period

#### Scenario: A point with an assumed area

- **WHEN** a point farm whose area was assumed is exported
- **THEN** its area cell is empty

#### Scenario: A required custom field uploaded again

- **WHEN** the country has a required custom text field `cert_rfa`, the farms carry it, and their export is uploaded again for that country, in either language
- **THEN** the farms parse with no errors and each has the same `cert_rfa` in `attributes`

#### Scenario: Number and date custom fields uploaded again

- **WHEN** a farm with a number custom field of 1234.5 and a date custom field of 2024-03-15 is exported in one language and uploaded in the other
- **THEN** it parses with no errors, with 1234.5 and `2024-03-15` in `attributes`

## ADDED Requirements

### Requirement: The GeoJSON export carries the configurable fields in the report

Every GeoJSON export (the downloads of "Polygon validation", "Deforestation analysis" and the report, and the report's per-farm GeoJSON link) SHALL write the farm's configurable fields by the selected country's fields:

- `region` and `association` SHALL be written, as today, only when that field is enabled and in the report; a field left out of the report, or disabled, SHALL NOT be a property.
- Each enabled custom field in the report SHALL be a property named after its `key`, with the farm's value (a number as a number, a date as its `YYYY-MM-DD` text), or `""` when the farm has none. A custom field that is disabled or out of the report SHALL NOT be a property.
- The documents SHALL NOT be written, as today.
- The TRACES properties (`ProducerName`, `ProducerCountry`, `ProductionPlace`, `Area`) and the core properties (`id`, `productionDate`, `productionDateEnd`, `production`, `productionQuantityUnit`, `cropType`) SHALL NOT change, whatever the configuration.
- The properties that only an export has (the validation `status`, the layer results) SHALL come after the farm's fields and win over a custom field of the same name.

When the country's fields could not be loaded, the export SHALL write `region` and `association` as today and no custom field. With the default configuration, every feature SHALL be identical to today's. The property names SHALL be the ones the geo file import reads, so a GeoJSON export can be uploaded again by method 2 with the fields it carries.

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
