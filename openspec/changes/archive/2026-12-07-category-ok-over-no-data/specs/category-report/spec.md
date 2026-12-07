## MODIFIED Requirements

### Requirement: One sheet per farm grouped by category

For each selected farm, the report SHALL include a sheet with the farm's data (ID, producer, crop, production, production date, country and region, area), its GeoJSON link and its documents, followed by its results grouped by category in the order of `GET /categories`. Each category SHALL show its name, its colour and its overall class: `flagged` when any of its layers is flagged, otherwise `ok` when any of its layers is ok, otherwise `unknown` (see `result-classification`, "A farm's class in a category"). Under it, each selected layer of that category SHALL be one row with the layer's name and period, the finding percentage and the result label. A farm SHALL have its sheet even when all its results are `null`.

#### Scenario: A null result

- **WHEN** a farm's result for one layer is `null`, another layer of the same category is `ok` and none is flagged
- **THEN** its sheet lists the null layer with "Sin dato" and no percentage, and the category shows its ok label

#### Scenario: Every result of a category null

- **WHEN** every result of a farm in a category is `null`
- **THEN** the category shows "Sin dato"

#### Scenario: Every result null

- **WHEN** every result of a farm is `null`
- **THEN** the report still includes that farm's sheet, with every layer as "Sin dato"

#### Scenario: Category summary

- **WHEN** a farm has no findings in two of three categories
- **THEN** its sheet says "2 de 3 categorías sin observaciones"
