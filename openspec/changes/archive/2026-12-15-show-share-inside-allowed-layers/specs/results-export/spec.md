## MODIFIED Requirements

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
