## ADDED Requirements

### Requirement: A farm's class in a category

Where a view gives a farm one class in a category from the classes of the category's layers (the
PDF report's category card and the report page's farm list), a farm SHALL be `flagged` in the
category when any of the category's layers classifies it `flagged`; otherwise `unknown` when any of
them classifies it `unknown`; otherwise `ok`. A category with no layer for the farm SHALL be
`unknown`.

#### Scenario: A finding in one of two layers

- **WHEN** a farm is `ok` in GFW and `flagged` in TMF, both in Deforestación
- **THEN** it is `flagged` in Deforestación

#### Scenario: No data does not count as ok

- **WHEN** a farm is `ok` in GFW and `unknown` in TMF
- **THEN** it is `unknown` in Deforestación, not `ok`

#### Scenario: Every layer ok

- **WHEN** a farm is `ok` in GFW and in TMF
- **THEN** it is `ok` in Deforestación

## MODIFIED Requirements

### Requirement: Each layer's rule comes from its category

In the stage 2 views (results table, per-layer counter, map groups, map popup, farm list), in the
PDF report and in the exports, the web SHALL classify a layer's results with the rule of the
layer's category: its polarity and its `thresholdPercentage` from `GET /categories`. When the
layer's `categoryId` is not among the country's categories, every result of that layer SHALL be
`unknown`; the web SHALL NOT fall back to another rule. How the report and the exports write each
class is in `category-report` and `results-export`.

#### Scenario: Required category

- **WHEN** a layer's category is `required` with a threshold of 5, and a result is `0.9`
- **THEN** the result is `flagged` in every stage 2 view, the PDF report and the exports

#### Scenario: Category threshold

- **WHEN** a layer's category is `avoid` with a threshold of 10, the global deforestation
  threshold is 2, and a result is `0.05`
- **THEN** the result is `ok` in every stage 2 view, the PDF report and the exports

#### Scenario: Category no longer listed

- **WHEN** an analysed layer's category is disabled after the analysis, so it is no longer in
  `GET /categories`
- **THEN** every result of that layer shows "Sin dato" and none counts as `ok` or `flagged`
