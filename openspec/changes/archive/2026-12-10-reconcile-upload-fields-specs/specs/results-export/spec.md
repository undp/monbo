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
- **THEN** the first 3 rows equal rows 1 to 3 of the default template fixture (`src/test/fixtures/upload-templates/`) over its 19 columns, and each farm row is the one the fixed template gives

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


