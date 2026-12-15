## ADDED Requirements

### Requirement: A layer's coverage is compared with the production period

On a farm's sheet and on its map pages, each layer whose category is temporal SHALL compare the
layer's coverage end (`periodEnd`) with the last day of the farm's production period
(`productionPeriod.end`, which equals the start for a single date). Both are `yyyy-mm-dd` days and
SHALL be compared as days, whatever the browser's time zone.

- When the production period ends after the coverage end, the layer's row SHALL add a line that
  starts "Cobertura incompleta" ("Incomplete coverage" in English) and gives the coverage end, the
  production end and the gap in months. The gap SHALL be the number of calendar months from the
  coverage end's month to the production end's month, and at least 1.
- When the layer's `periodEnd` is null, the row SHALL add a line saying the layer's coverage was not
  reported by its source, so it can't be compared with the production date. It SHALL NOT print a gap.
- When the production period ends on or before the coverage end, the row SHALL add nothing.
- A layer of a non-temporal category, or of an unknown category, SHALL add nothing.

The line SHALL NOT change the layer's result, its chip, its category's verdict or the count of
categories without findings.

#### Scenario: Production after the coverage

- **WHEN** a farm produced until 2025-06-15 and GFW and TMF have `periodEnd` 2023-12-31, in Spanish
- **THEN** the rows of GFW and TMF on its sheet each say "Cobertura incompleta", "31-12-2023", "15-06-2025" and "18 meses"

#### Scenario: In English

- **WHEN** the same report is in English
- **THEN** each row says "Incomplete coverage", "2023-12-31", "2025-06-15" and "18 months"

#### Scenario: A range that ends after the coverage

- **WHEN** a farm's production period is 2023-06-01 to 2024-02-10 and the layer's `periodEnd` is 2023-12-31
- **THEN** the row says "Cobertura incompleta" with a gap of 2 months

#### Scenario: One day after the coverage

- **WHEN** a farm produced on 2024-01-01 and the layer's `periodEnd` is 2023-12-31
- **THEN** the row says "Cobertura incompleta" with a gap of 1 month

#### Scenario: Production within the coverage

- **WHEN** a farm produced on 2023-12-31 or earlier and the layer's `periodEnd` is 2023-12-31
- **THEN** the row adds no coverage line

#### Scenario: Coverage not reported

- **WHEN** a temporal layer has `periodEnd` null
- **THEN** its row says the coverage was not reported by the source and can't be compared, and shows no gap

#### Scenario: A non-temporal layer

- **WHEN** the report includes a layer of a non-temporal category, such as protected areas
- **THEN** its row adds no coverage line, whatever its `periodEnd`

#### Scenario: The verdict is unchanged

- **WHEN** a farm's deforestation layers have no loss and their coverage is incomplete
- **THEN** the layers and the category keep their "ok" label, and the count of categories without findings is the same as without the line

#### Scenario: The map page

- **WHEN** a farm produced until 2025-06-15 and GFW has `periodEnd` 2023-12-31
- **THEN** GFW's map page for that farm shows the same "Cobertura incompleta" line under the layer's result
