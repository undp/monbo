## ADDED Requirements

### Requirement: Admin UI edits a layer's coverage period and dataset

The layer form SHALL have a section, after the layer's data and before the texts per language, with four optional fields for every category: the period start and end and the dataset release date as date inputs, and the dataset version as text of at most 100 characters. The form SHALL load the stored values, send all four on every save (`null` for an empty field) and SHALL NOT save, without calling the API, when a date is not a calendar date with a year from 1900 to 2100 or the start is later than the end. All texts SHALL be in `en` and `es`.

#### Scenario: Edit and save

- **WHEN** a CO admin opens GFW, types the period `2021-01-01` to `2023-12-31` and the version `GFC-2023-v1.11`, and saves
- **THEN** the API receives those values with `dataset_release_date: null`

#### Scenario: Existing values kept

- **WHEN** an admin opens a layer whose period is stored and changes only its pixel size
- **THEN** the save sends the stored period unchanged

#### Scenario: Start after end

- **WHEN** an admin types a period start later than the period end and saves
- **THEN** the period end field shows the error and nothing is sent to the API
