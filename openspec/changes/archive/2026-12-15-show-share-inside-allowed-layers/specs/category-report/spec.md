## MODIFIED Requirements

### Requirement: Results are classified with the layer's category

The report and the exports SHALL classify each farm's result for a layer with the rule of the layer's category (its polarity and its resolved threshold from `GET /categories`), through the web's one classification function. The text of a result SHALL be the category's `resultLabels.ok` or `resultLabels.flagged` in the report's language, and "Sin dato" / "No data" when the result is `unknown`. The percentage shown in the report SHALL match the result's label and be named after what it measures: for an `avoid` category, the finding (`value`), named "Hallazgo" / "Finding"; for a `required` one, the share inside the layer (`value`), named "Dentro de la capa" / "Inside the layer", when the result is `ok`, and the share outside (`1 − value`), named "Fuera de la capa" / "Outside the layer", when it is `flagged`. A share inside below 100 % SHALL never read "100%". A layer whose category is not among the country's categories SHALL have every result shown as "Sin dato" / "No data", never classified with another category's rule.

#### Scenario: Required category

- **WHEN** a farm's result for an agricultural-frontier layer (`required`, threshold 5) is `0.82`
- **THEN** it is shown as "Fuera de la capa 18%" with the category's flagged label

#### Scenario: Fully inside a required layer

- **WHEN** a farm's result for the same layer is `1`
- **THEN** the farm sheet and the map page show "Dentro de la capa 100%" with the category's ok label, and no "Hallazgo 0%"

#### Scenario: Avoid category under its threshold

- **WHEN** a farm's result for a deforestation layer (`avoid`, threshold 2) is `0.01`
- **THEN** it is shown with the category's ok label and a finding of 1 %

#### Scenario: Unknown category

- **WHEN** a selected layer's `categoryId` is not in the country's categories
- **THEN** its results are shown as "No data", and no ok or flagged label is printed for them

### Requirement: Generic methodology page

The report SHALL include one methodology page that explains, without naming deforestation as the only analysis: the formula (share of the polygon's area that coincides with the layer), what the finding is for an `avoid` and a `required` category, that for a `required` category a result without findings shows the share inside the layer, that a result has findings when the finding is above the category's threshold, that "No data" means the result of a layer could not be computed, and how a category takes its result from its layers: a layer with no data never counts as without findings by itself, but a category without findings counts as without findings when at least one of its layers has a result, and stays "No data" only when none does. It SHALL list each category of the selected layers with its description, polarity reading, threshold and both result labels, and each selected layer with its category, source, period and resolution (its coverage is on its scope and limits page).

#### Scenario: Required category explained

- **WHEN** the report includes an agricultural-frontier category
- **THEN** the methodology page says that for it the finding is the share of the polygon outside the layer and that a polygon without findings shows the share inside it, and shows its threshold and its two labels

#### Scenario: The category rule is stated

- **WHEN** a user reads the methodology page in Spanish or English
- **THEN** it states that a category without findings is without findings when at least one of its layers has a result, and "No data" only when none does
