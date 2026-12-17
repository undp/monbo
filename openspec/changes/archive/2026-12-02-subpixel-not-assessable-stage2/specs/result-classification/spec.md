## ADDED Requirements

### Requirement: Stage 2 shows a not-assessable result

In stage 2, the results table cell, the map popup and the farm list SHALL show a not-assessable result (see "A farm smaller than one pixel is not assessable") as "No evaluable a N m" / "Not assessable at N m", with the colours of a result without data and no finding. The map SHALL list the farm in the "No data" group, and the per-layer counter, the category summaries, the footer counts and the report's farm list SHALL count it as without data, never as without observations.

#### Scenario: Results table and popup

- **WHEN** a 40 m² farm has a result of `0` on a 30 m layer
- **THEN** its cell and its map popup read "No evaluable a 30 m", and the layer's counter does not count it as without observations

#### Scenario: Map groups

- **WHEN** the same farm is shown on the map for that layer
- **THEN** it is in the "No data" group, not in the group without observations

#### Scenario: A finer layer

- **WHEN** a 400 m² farm has a result of `0` on a 10 m layer
- **THEN** its cell for that layer shows the category's `ok` label
