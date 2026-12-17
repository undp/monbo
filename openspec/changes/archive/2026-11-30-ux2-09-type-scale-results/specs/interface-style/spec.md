## ADDED Requirements

### Requirement: The results screens are on the type scale

The validation results and the territorial analysis pages (layer selection, results table, summary
cards and map view) SHALL use only the six sizes of the type scale. A summary card's main number
SHALL be 28 px. A layer card's resolution and period tags SHALL be 12 px. An illustration larger
than 42 px, such as the empty results' Monbo icon, SHALL keep its size through its width and height.

#### Scenario: Summary cards

- **WHEN** the user opens the validation results or the territorial results
- **THEN** each summary card's main number is 28 px

#### Scenario: A layer card's tags

- **WHEN** the user opens `/territorial-analysis/layers`
- **THEN** each layer's resolution and period tags are 12 px

#### Scenario: Empty results

- **WHEN** a search leaves the validation results empty
- **THEN** the Monbo illustration is still 64 px wide and tall
