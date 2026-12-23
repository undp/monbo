# results-export Specification

## Purpose
How the web writes the results of "Polygon validation" and "Deforestation analysis" to Excel: in the upload template's columns, so each value sits under its header and a downloaded file can be uploaded again.
## Requirements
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

### Requirement: Layer results are exported by category and layer

The Excel export of the layer analysis SHALL write, after the template's columns, two columns per analysed layer, in the order of the categories of `GET /categories` and then of the layers: a percentage and the result label. The percentage SHALL be the finding for an `avoid` category or a layer without one, and the share of the farm inside the layer (`value`) for a `required` category, whatever the result's class, so a column means the same in every row. Their headers SHALL be in the user's language and name the layer's category and the layer (for example "Deforestación · GFW 2021–2023 — % hallazgo", "Frontera agrícola · UPRA 2023 — % dentro de la capa" and "Frontera agrícola · UPRA 2023 — Resultado"). The values SHALL follow the report's classification (see `category-report`): the category's `ok` or `flagged` label, and the percentage, which in the Excel SHALL be a numeric cell in percent, so it can be sorted and filtered the same in any language. The percentage cell SHALL keep its precision, dropping only floating-point noise (12 significant digits): a finding above 0 SHALL never be written as `0`, so the cell never contradicts a flagged label. A `null` or missing result SHALL be "Sin dato" / "No data", as text, in both columns. The columns SHALL cover every analysed layer, also one whose category is no longer among the country's categories (disabled or broken after the analysis): its results are "No data" and its category is named "Sin categoría" / "No category". The sheet's name SHALL be in the user's language. The GeoJSON export SHALL add the same two values per layer to each feature's properties, under the same localized names, with the percentage as formatted text ("18%", "< 2%"). When two analysed layers would get the same header (the same category, acronym and period), each of their names SHALL end with " #<layer id>" ("Deforestación · MAATE #2 — % hallazgo"), so no column is repeated and no GeoJSON property is overwritten; the headers of layers that do not collide SHALL NOT change.

#### Scenario: English Excel

- **WHEN** the layer results are exported to Excel with the interface in English
- **THEN** every results header and the sheet name are in English, and each names its category and layer

#### Scenario: Spanish GeoJSON

- **WHEN** the layer results are exported to GeoJSON with the interface in Spanish
- **THEN** each feature has, per layer, a property for the percentage and one for the result, named in Spanish with the category and the layer

#### Scenario: Null result

- **WHEN** a farm's result for a layer is `null`
- **THEN** both of that layer's columns say "Sin dato" in Spanish ("No data" in English), and the farm's row is still exported

#### Scenario: Required category

- **WHEN** a farm's result for a `required` layer with threshold 5 is `0.82`
- **THEN** its "% dentro de la capa" cell is the number 82 and its result cell the category's flagged label
- **AND** a farm with a result of `1` has the number 100 and the category's ok label

#### Scenario: Tiny finding over a 0 % threshold

- **WHEN** a farm's deforestation finding is 0.00004 % (a result of `0.0000004`) and the threshold is 0 %
- **THEN** its result cell is the flagged label and its finding cell is the number 0.00004, not 0

#### Scenario: Layer whose category was disabled

- **WHEN** a layer was analysed and its category is disabled before the export
- **THEN** the Excel and the GeoJSON still have its two columns, named after "Sin categoría", with "Sin dato" for every farm

#### Scenario: Export can still be uploaded

- **WHEN** a layer-results export is uploaded again as a farms file
- **THEN** the farms parse as before: the result columns come after the template's columns and are ignored

### Requirement: The GeoJSON export writes each farm's area for the EUDR

Each feature of a GeoJSON export SHALL carry `Area` as a JSON number: the farm's area in
hectares (its area in m² divided by 10,000), not rounded, for points and polygons alike. When
the area could not be computed (`null` or `-1`), the feature SHALL NOT have an `Area` property.
When the farm is a point whose area was assumed (`areaEstimated` true), the feature SHALL NOT have
an `Area` property either: TRACES then assigns the point its own default, the same 4 ha Monbo
analysed. `Area` SHALL never be written as a string. Uploading a GeoJSON whose `Area` is `0` or
`"0"`, as exports made before this rule wrote, SHALL still read it as a missing area.

#### Scenario: Point farm

- **WHEN** a point farm of 2.5 ha is exported to GeoJSON
- **THEN** its feature has `"Area": 2.5`

#### Scenario: Polygon farm

- **WHEN** a polygon farm of 67,074.88 m² is exported to GeoJSON
- **THEN** its feature has `"Area": 6.707488`

#### Scenario: Area not computed

- **WHEN** a farm whose area is `-1` is exported to GeoJSON
- **THEN** its feature has no `Area` property

#### Scenario: Point with an assumed area

- **WHEN** a point farm whose area was assumed is exported to GeoJSON
- **THEN** its feature has no `Area` property

#### Scenario: An old export uploaded again

- **WHEN** a GeoJSON exported with `"Area": "0"` is uploaded
- **THEN** its farms have no area, and a point gets the default area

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

### Requirement: The GeoJSON export follows the TRACES file format

Every GeoJSON export (the downloads of "Polygon validation", "Deforestation analysis" and the
report, and the report's per-farm GeoJSON link) SHALL follow the TRACES GeoJSON File Description:

- Each feature SHALL carry `ProducerName`, `ProducerCountry` and `ProductionPlace`, with that exact
  case, and `Area` under the rule of "The GeoJSON export writes each farm's area for the EUDR".
  `ProductionPlace` SHALL be the farm's ID.
- Every coordinate SHALL be rounded to 6 decimals. In every ring, a vertex equal to the one
  before it after rounding SHALL be dropped. Every ring SHALL stay closed: its last position
  equal to its first.
- The feature SHALL NOT carry the `coordinates` text property; the geometry carries the
  coordinates.
- The file SHALL be written as compact JSON, without indentation.
- When the saved file is larger than 25 MB (25,000,000 bytes), the user SHALL see a warning that
  TRACES accepts up to 25 MB per due-diligence statement, with the file's size. The file SHALL be
  saved anyway.

The geometry sent to the layer image endpoint and the Excel export's coordinates SHALL keep the
farm's full precision.

#### Scenario: TRACES properties

- **WHEN** a polygon farm with ID `F07`, producer "Luis Mora", country `CR` and 6.707488 ha is
  exported to GeoJSON
- **THEN** its feature has `"ProducerName": "Luis Mora"`, `"ProducerCountry": "CR"`,
  `"ProductionPlace": "F07"` and `"Area": 6.707488`, and no `coordinates` property

#### Scenario: Coordinates with more than 6 decimals

- **WHEN** a farm whose vertices have 10 decimals is exported to GeoJSON
- **THEN** no coordinate of its geometry has more than 6 decimals, and each is the original
  rounded to 6 decimals

#### Scenario: Two vertices that collapse when rounded

- **WHEN** a polygon has two consecutive vertices that differ only after the sixth decimal
- **THEN** its exported ring has one of them, no two consecutive positions are equal, the ring
  has at least 4 positions and its last position equals its first

#### Scenario: The vertex before the closing one collapses

- **WHEN** a polygon's last vertex before the closing position differs from the first vertex only
  after the sixth decimal
- **THEN** its exported ring has no two consecutive equal positions and is still closed

#### Scenario: Images keep full precision

- **WHEN** the layer image of a farm whose vertices have 10 decimals is requested
- **THEN** the geometry sent to the image endpoint has the 10 decimals

#### Scenario: File over 25 MB

- **WHEN** a GeoJSON export larger than 25 MB is saved
- **THEN** the file is saved and a warning says TRACES accepts up to 25 MB per due-diligence
  statement, with the file's size

#### Scenario: File within the limit

- **WHEN** a GeoJSON export of 25 MB or less is saved
- **THEN** the file is saved with no warning

### Requirement: A not-assessable result is exported as such

The Excel and GeoJSON exports of the layer analysis SHALL write a not-assessable result (see `result-classification`) as "No evaluable a N m" / "Not assessable at N m", as text, in both of that layer's columns (finding and result), in the user's language. They SHALL NOT write its ratio as a finding.

#### Scenario: Excel, sub-pixel farm

- **WHEN** a 40 m² farm with a result of `0` on a 30 m layer is exported to Excel in Spanish
- **THEN** both of that layer's cells read "No evaluable a 30 m", and its row is still exported

#### Scenario: GeoJSON, English

- **WHEN** the same farm is exported to GeoJSON in English
- **THEN** both of that layer's properties read "Not assessable at 30 m"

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

### Requirement: Exports carry the polygon's justification

The layer-analysis exports SHALL carry each farm's justification (see `territorial-analysis`, "A
polygon's result can carry a justification"), exactly as stored:

- The Excel export SHALL add one last column, after the country's upload template columns and the
  results' columns, headed "Justificación" ("Justification" in English), with each farm's justification as text
  and an empty cell for a farm without one. The column SHALL be written only when at least one
  exported farm has a justification.
- The GeoJSON exports (the stage 2 download and the report's) SHALL add to the properties of each
  feature whose farm has a justification a "Justificación" ("Justification") property with it. A feature whose farm
  has no justification SHALL NOT have the property.
- The report's per-farm GeoJSON link SHALL NOT carry the justification.

Uploading an Excel export with justifications as a farms file SHALL give back the same farms, ignoring the
justification column as it ignores the results' columns. An export without justifications SHALL be written
exactly as before this requirement.

#### Scenario: Excel with a justification

- **WHEN** CO-0002 has the justification "Acta adjunta.", CO-0003 has none, and the layer results are
  exported to Excel in Spanish
- **THEN** the last header is "Justificación", CO-0002's last cell is "Acta adjunta." and CO-0003's
  is empty

#### Scenario: Excel without justifications

- **WHEN** no exported farm has a justification
- **THEN** the Excel has no "Justificación" column

#### Scenario: GeoJSON with a justification

- **WHEN** the same farms are exported to GeoJSON in English
- **THEN** CO-0002's feature has `"Justification": "Acta adjunta."` and CO-0003's feature has no
  `Justification` property

#### Scenario: The report's GeoJSON

- **WHEN** the user downloads the report's GeoJSON with CO-0002 ticked
- **THEN** CO-0002's feature has the "Justificación" property

#### Scenario: The PDF's GeoJSON link

- **WHEN** CO-0002 has a justification and its sheet is printed
- **THEN** the sheet's GeoJSON link does not contain the justification

#### Scenario: Uploading the export again

- **WHEN** an Excel export with justifications is uploaded again as a farms file
- **THEN** the farms parse as before, and no polygon has a justification

#### Scenario: A justification with the country's custom fields

- **WHEN** the country has the custom field `cert_rfa`, CO-0002 has the justification "Acta adjunta.",
  and the layer results are exported to Excel and uploaded again with the same fields
- **THEN** the "Justificación" column comes after the template's columns (`cert_rfa` among them) and
  the results' columns, and the farms parse with their `cert_rfa` value and no justification

